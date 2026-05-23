const vscode = require("vscode");

// ─── তোমার OpenRouter API Key এখানে বসাও ────────────────────────────────────
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY || "YOUR_API_KEY_HERE";
const MODEL = "minimax/minimax-m2.5:free";
// ─────────────────────────────────────────────────────────────────────────────

function buildPrompt(code) {
  return `তুমি একজন বাংলা programming শিক্ষক। নিচের code টি beginners-দের জন্য সহজ বাংলায় ব্যাখ্যা করো।

নিয়ম:
- খুব সহজ বাংলা ব্যবহার করো
- ছোট করে রাখো
- Function, loop, condition থাকলে সেটা আলাদা করে বলো
- দরকার না হলে English ব্যবহার করো না

এই format এ উত্তর দাও:

🔹 কাজ:
(এক লাইনে code টি কী করে)

🔹 কিভাবে কাজ করে:
(২-৩ লাইনে step by step)

🔹 গুরুত্বপূর্ণ অংশ:
(key parts / keywords সম্পর্কে বলো)

Code:
\`\`\`
${code}
\`\`\``;
}

async function explainWithOpenRouter(code) {
  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://github.com/code2bangla",
      "X-Title": "Code2Bangla VS Code Extension"
    },
    body: JSON.stringify({
      model: MODEL,
      messages: [{ role: "user", content: buildPrompt(code) }],
      stream: true,
      max_tokens: 1000
    })
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`API Error ${response.status}: ${err}`);
  }

  let fullText = "";
  const reader = response.body.getReader();
  const decoder = new TextDecoder();

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    const chunk = decoder.decode(value);
    const lines = chunk.split("\n").filter(l => l.startsWith("data: "));

    for (const line of lines) {
      const data = line.slice(6).trim();
      if (data === "[DONE]") continue;
      try {
        const parsed = JSON.parse(data);
        const content = parsed.choices?.[0]?.delta?.content;
        if (content) fullText += content;
      } catch {
        // skip bad chunk
      }
    }
  }

  return fullText;
}

function showResultPanel(context, code, explanation) {
  const panel = vscode.window.createWebviewPanel(
    "code2bangla",
    "🔵 Code2Bangla ব্যাখ্যা",
    vscode.ViewColumn.Beside,
    { enableScripts: false }
  );

  const esc = (s) =>
    s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

  const formatted = esc(explanation)
    .replace(/🔹 ([^\n:]+):/g, '<h3 class="section-title">🔹 $1</h3>')
    .replace(/\n/g, "<br>");

  panel.webview.html = `<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Code2Bangla</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;600;700&family=JetBrains+Mono:wght@400;600&display=swap');

    * { box-sizing: border-box; margin: 0; padding: 0; }

    body {
      font-family: 'Hind Siliguri', sans-serif;
      background: #0f0f17;
      color: #e8e8f0;
      padding: 24px;
      min-height: 100vh;
    }

    .header {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 24px;
      padding-bottom: 16px;
      border-bottom: 1px solid #2a2a3e;
    }

    .logo {
      width: 36px; height: 36px;
      background: linear-gradient(135deg, #4f8ef7, #a855f7);
      border-radius: 8px;
      display: flex; align-items: center; justify-content: center;
      font-size: 18px;
    }

    .header h1 {
      font-size: 18px; font-weight: 700;
      background: linear-gradient(135deg, #4f8ef7, #a855f7);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }

    .badge {
      margin-left: auto;
      font-size: 11px;
      background: #1e1e30;
      border: 1px solid #2a2a3e;
      padding: 4px 10px;
      border-radius: 20px;
      color: #888;
    }

    .code-block {
      background: #1a1a2e;
      border: 1px solid #2a2a3e;
      border-radius: 10px;
      padding: 16px;
      margin-bottom: 20px;
      overflow-x: auto;
    }

    .code-label {
      font-size: 11px; color: #4f8ef7;
      font-weight: 600; letter-spacing: 1px;
      text-transform: uppercase; margin-bottom: 10px;
    }

    .code-block pre {
      font-family: 'JetBrains Mono', monospace;
      font-size: 13px; color: #c9d1d9;
      white-space: pre-wrap; word-break: break-word;
    }

    .explanation {
      background: #13132b;
      border: 1px solid #2a2a3e;
      border-radius: 10px;
      padding: 20px;
      line-height: 1.9;
      font-size: 15px;
    }

    .section-title {
      color: #4f8ef7; font-size: 15px; font-weight: 700;
      margin: 16px 0 8px 0; display: block;
    }
    .section-title:first-child { margin-top: 0; }

    .footer {
      margin-top: 20px; text-align: center;
      font-size: 12px; color: #333;
    }
  </style>
</head>
<body>
  <div class="header">
    <div class="logo">🔵</div>
    <h1>Code2Bangla</h1>
    <span class="badge">by Sheikh Noor Abdullah</span>
  </div>

  <div class="code-block">
    <div class="code-label">📝 তোমার Code</div>
    <pre>${esc(code)}</pre>
  </div>

  <div class="explanation">
    ${formatted}
  </div>

  <div class="footer">Code2Bangla · Powered by OpenRouter AI</div>
</body>
</html>`;
}

function activate(context) {
  const cmd = vscode.commands.registerCommand("code2bangla.explain", async () => {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      vscode.window.showErrorMessage("কোনো editor খোলা নেই!");
      return;
    }

    const selectedText = editor.document.getText(editor.selection).trim();
    if (!selectedText) {
      vscode.window.showWarningMessage("আগে code select করো, তারপর right-click করো।");
      return;
    }

    await vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title: "🔵 Code2Bangla",
        cancellable: false
      },
      async (progress) => {
        progress.report({ message: "AI ভাবছে... একটু অপেক্ষা করো ⏳" });
        try {
          const explanation = await explainWithOpenRouter(selectedText);
          showResultPanel(context, selectedText, explanation);
        } catch (err) {
          vscode.window.showErrorMessage(`❌ Error: ${err.message}`);
          console.error("Code2Bangla Error:", err);
        }
      }
    );
  });

  context.subscriptions.push(cmd);
}

function deactivate() {}

module.exports = { activate, deactivate };
