import * as vscode from "vscode";
import { getNonce } from "../getNonce";
import { TaskProvider } from "../extension";

export class SamplePanel {
  /**
   * Track the currently panel. Only allow a single panel to exist at a time.
   */
  public static currentPanel: SamplePanel | undefined;
  private _taskProvider?: TaskProvider;

  public static readonly viewType = "meh";

  private readonly _panel: vscode.WebviewPanel;
  private readonly _extensionUri: vscode.Uri;
  private _disposables: vscode.Disposable[] = [];

  public static createOrShow(extensionUri: vscode.Uri, taskProvider?: TaskProvider) {
    const column = vscode.window.activeTextEditor
      ? vscode.window.activeTextEditor.viewColumn
      : undefined;

    if (SamplePanel.currentPanel) {
      SamplePanel.currentPanel._panel.reveal(column);
      SamplePanel.currentPanel._update();
      SamplePanel.currentPanel._taskProvider = taskProvider;
      return;
    }

    const panel = vscode.window.createWebviewPanel(
      SamplePanel.viewType,
      "meh",
      column || vscode.ViewColumn.One,
      {
        enableScripts: true,
        localResourceRoots: [
          vscode.Uri.joinPath(extensionUri, "media"),
          vscode.Uri.joinPath(extensionUri, "out/compiled"),
        ],
      }
    );

    SamplePanel.currentPanel = new SamplePanel(panel, extensionUri, taskProvider);
  }

  public static kill() {
    SamplePanel.currentPanel?.dispose();
    SamplePanel.currentPanel = undefined;
  }

  public static revive(panel: vscode.WebviewPanel, extensionUri: vscode.Uri) {
    SamplePanel.currentPanel = new SamplePanel(panel, extensionUri);
  }

  private constructor(panel: vscode.WebviewPanel, extensionUri: vscode.Uri, taskProvider?: TaskProvider) {
    this._panel = panel;
    this._extensionUri = extensionUri;
    this._taskProvider = taskProvider;
    this._update();
    this._panel.onDidDispose(() => this.dispose(), null, this._disposables);
  }

  public dispose() {
    SamplePanel.currentPanel = undefined;

    // Clean up our resources
    this._panel.dispose();

    while (this._disposables.length) {
      const x = this._disposables.pop();
      if (x) {
        x.dispose();
      }
    }
  }

  private async _update() {
    const webview = this._panel.webview;

    this._panel.webview.html = this._getHtmlForWebview(webview);
    webview.onDidReceiveMessage(async (data) => {
      switch (data.type) {
        case "addTask": {
          if (!data.title) {
            vscode.window.showErrorMessage("Title is required.");
            return;
          }
          try {
            const res = await fetch('http://localhost:3000/task', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ title: data.title, description: data.description })
            });
            if (!res.ok) {
              throw new Error(`HTTP ${res.status}`);
            }
            vscode.window.showInformationMessage('Task added successfully!');
            // Refresh the list
            if (this._taskProvider) {
              await this._taskProvider.fetchTasks();
            }
          } catch (err) {
            vscode.window.showErrorMessage(`Failed to add task: ${err}`);
          }
          break;
        }
        case "onInfo": {
          if (!data.value) {
            return;
          }
          vscode.window.showInformationMessage(data.value);
          break;
        }
        case "onError": {
          if (!data.value) {
            return;
          }
          vscode.window.showErrorMessage(data.value);
          break;
        }
      }
    });
  }

  private _getHtmlForWebview(webview: vscode.Webview) {
    // // And the uri we use to load this script in the webview
    // const scriptUri = webview.asWebviewUri(
    //   vscode.Uri.joinPath(this._extensionUri, "out", "compiled/swiper.js")
    // );

    // Local path to css styles
    const styleResetPath = vscode.Uri.joinPath(
      this._extensionUri,
      "media",
      "reset.css"
    );
    const stylesPathMainPath = vscode.Uri.joinPath(
      this._extensionUri,
      "media",
      "vscode.css"
    );

    // Uri to load styles into webview
    const stylesResetUri = webview.asWebviewUri(styleResetPath);
    const stylesMainUri = webview.asWebviewUri(stylesPathMainPath);
    // const cssUri = webview.asWebviewUri(
    //   vscode.Uri.joinPath(this._extensionUri, "out", "compiled/swiper.css")
    // );

    // Use a nonce to only allow specific scripts to be run
    const nonce = getNonce();

    return /*html*/ `
      <!DOCTYPE html>
      <html lang="en">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>VSinder</title>
            <style>
              body {
              font-family: Arial, sans-serif;
              max-width: 600px;
              margin: 0 auto;
              padding: 20px;
              background-color: #f5f5f5;
              }
              h1 {
              color: #333;
              text-align: center;
              margin-bottom: 30px;
              }
              .form-container {
              background: white;
              padding: 30px;
              border-radius: 10px;
              box-shadow: 0 2px 10px rgba(0,0,0,0.1);
              }
              .form-group {
              margin-bottom: 20px;
              }
              label {
              display: block;
              margin-bottom: 8px;
              font-weight: bold;
              color: #333;
              }
              input[type="text"], textarea {
              width: 100%;
              padding: 12px;
              border: 2px solid #ddd;
              border-radius: 5px;
              font-size: 16px;
              box-sizing: border-box;
              transition: border-color 0.3s;
              }
              input[type="text"]:focus, textarea:focus {
              outline: none;
              border-color: #007bff;
              }
              textarea {
              height: 120px;
              resize: vertical;
              }
              .submit-btn {
              background-color: #007bff;
              color: white;
              padding: 12px 30px;
              border: none;
              border-radius: 5px;
              font-size: 16px;
              cursor: pointer;
              transition: background-color 0.3s;
              width: 100%;
              }
              .submit-btn:hover {
              background-color: #0056b3;
              }
            </style>
        </head>
        <body>
            <h1>VSinder</h1>
            <div class="form-container">
              <form id="vsinderForm">
                  <div class="form-group">
                    <label for="title">Title:</label>
                    <input type="text" id="title" name="title" required>
                  </div>
                  <div class="form-group">
                    <label for="description">Description:</label>
                    <textarea id="description" name="description" required></textarea>
                  </div>
                  <button type="submit" class="submit-btn">Submit</button>
              </form>
            </div>
            <script>
              const vscode = acquireVsCodeApi();
              document.getElementById('vsinderForm').addEventListener('submit', function(e) {
                e.preventDefault();
                const title = document.getElementById('title').value;
                const description = document.getElementById('description').value;
                if (title && description) {
                  vscode.postMessage({
                    type: 'addTask',
                    title,
                    description
                  });
                } else {
                  vscode.postMessage({
                    type: 'onError',
                    value: 'Please fill in all fields.'
                  });
                }
              });
            </script>
        </body>
      </html>`;
  }
}