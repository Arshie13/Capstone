import * as vscode from 'vscode';
import 'node-fetch';
import { SamplePanel } from './Panel/SwiperPanel';

export class TaskProvider implements vscode.TreeDataProvider<TaskItem> {
  private _onDidChangeTreeData: vscode.EventEmitter<TaskItem | undefined | void> = new vscode.EventEmitter<TaskItem | undefined | void>();
  readonly onDidChangeTreeData: vscode.Event<TaskItem | undefined | void> = this._onDidChangeTreeData.event;

  private tasks: TaskItem[] = [];

  constructor(private apiUrl: string) { }

  refresh(): void {
    this._onDidChangeTreeData.fire();
  }

  async fetchTasks() {
    try {
      const res = await fetch(this.apiUrl);
      const data = await res.json() as any[];
      console.log(data);
      this.tasks = data.map((task: any) => new TaskItem(task.title));
      this.refresh();
    } catch (err) {
      vscode.window.showErrorMessage('Failed to load tasks');
    }
  }

  getTreeItem(element: TaskItem): vscode.TreeItem {
    return element;
  }

  getChildren(): TaskItem[] {
    return this.tasks;
  }
}

class TaskWebviewProvider implements vscode.WebviewViewProvider {
  constructor(private readonly extensionUri: vscode.Uri) { }

  resolveWebviewView(
    webviewView: vscode.WebviewView
  ): void {
    webviewView.webview.options = {
      enableScripts: true
    };

    webviewView.webview.html = this.getHtml(webviewView.webview);

    // Handle messages from Webview
    webviewView.webview.onDidReceiveMessage(async (message) => {
      if (message.command === 'addTask') {
        try {
          const res = await fetch('http://localhost:3000/tasks', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ title: message.text })
          });

          if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
          }
          vscode.window.showInformationMessage('Task added successfully!');
        } catch (err) {
          vscode.window.showErrorMessage(`Failed to add task: ${err}`);
        }
      }
    });
  }

  private getHtml(webview: vscode.Webview): string {
    return /* html */`
      <!DOCTYPE html>
      <html lang="en">
      <body>
        <input type="text" id="taskInput" placeholder="Enter task" style="width:80%" />
        <button id="addBtn">Add Task</button>
        <script>
          const vscode = acquireVsCodeApi();
          document.getElementById('addBtn').addEventListener('click', () => {
            const text = document.getElementById('taskInput').value;
            vscode.postMessage({ command: 'addTask', text });
          });
        </script>
      </body>
      </html>
    `;
  }
}

class TaskItem extends vscode.TreeItem {
  constructor(label: string) {
    super(label, vscode.TreeItemCollapsibleState.None);
  }
}

export function activate(context: vscode.ExtensionContext) {
  const apiUrl = 'http://localhost:3000/tasks';
  const taskProvider = new TaskProvider(apiUrl);

  vscode.window.registerTreeDataProvider('abideTasks', taskProvider);

  // Refresh button
  const refreshCommand = vscode.commands.registerCommand('abide.refreshTasks', () => {
    taskProvider.fetchTasks();
  });

  // Add task button with POST request
  const addTaskCommand = vscode.commands.registerCommand('abide.addTask', async () => {
    // First input for title
    const title = await vscode.window.showInputBox({
      prompt: 'Enter new task title',
      placeHolder: 'e.g. Fix bug #42'
    });
    if (!title) {
      return;
    };

    // Second input for description
    const description = await vscode.window.showInputBox({
      prompt: 'Enter task description',
      placeHolder: 'Optional details for this task'
    });

    try {
      const res = await fetch('http://localhost:3000/task', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, description })
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      vscode.window.showInformationMessage('Task added successfully!');
      taskProvider.fetchTasks();
    } catch (err) {
      vscode.window.showErrorMessage(`Failed to add task: ${err}`);
    }
  });

  context.subscriptions.push(refreshCommand, addTaskCommand);
  context.subscriptions.push(
    vscode.commands.registerCommand('abide.showPanel', () => {
      SamplePanel.createOrShow(context.extensionUri, taskProvider);
    })
  );

  // Initial fetch
  taskProvider.fetchTasks();
}

export function deactivate() { }
