// Types
type JSONValue = string | number | boolean | null | JSONObject | JSONArray;
interface JSONObject {
  [key: string]: JSONValue;
}
type JSONArray = JSONValue[];

interface TreeNode {
  key: string;
  value: JSONValue;
  type: string;
  isCollapsed: boolean;
  parent?: TreeNode;
}

// State management
class EditorState {
  private items: JSONObject[] = [];
  private currentIndex: number = -1;
  private editingData: JSONObject | null = null;

  setItems(items: JSONObject[]) {
    this.items = items;
    this.currentIndex = -1;
    this.editingData = null;
  }

  getItems(): JSONObject[] {
    return this.items;
  }

  selectItem(index: number) {
    this.currentIndex = index;
    this.editingData = JSON.parse(JSON.stringify(this.items[index]));
  }

  getCurrentIndex(): number {
    return this.currentIndex;
  }

  getEditingData(): JSONObject | null {
    return this.editingData;
  }

  saveCurrentEdit() {
    if (this.currentIndex >= 0 && this.editingData) {
      this.items[this.currentIndex] = JSON.parse(JSON.stringify(this.editingData));
    }
  }

  cancelEdit() {
    this.currentIndex = -1;
    this.editingData = null;
  }

  updateEditingData(newData: JSONObject) {
    this.editingData = newData;
  }

  sortItems(ascending: boolean) {
    const firstKey = this.items.length > 0 ? Object.keys(this.items[0]!)[0] : null;
    if (!firstKey) return;

    this.items.sort((a, b) => {
      const aVal = JSON.stringify(a[firstKey]);
      const bVal = JSON.stringify(b[firstKey]);
      return ascending ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
    });
  }

  exportJSONL(): string {
    return this.items.map(item => JSON.stringify(item)).join('\n');
  }
}

const state = new EditorState();

// JSONL parsing and list view
function parseJSONL(text: string): JSONObject[] {
  const lines = text.split('\n').filter(line => line.trim());
  const items: JSONObject[] = [];

  for (const line of lines) {
    try {
      const parsed = JSON.parse(line);
      if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
        items.push(parsed as JSONObject);
      }
    } catch (e) {
      console.error('Failed to parse line:', line, e);
    }
  }

  return items;
}

function renderItemsList() {
  const container = document.getElementById('itemsList');
  if (!container) return;

  const items = state.getItems();
  const currentIndex = state.getCurrentIndex();

  if (items.length === 0) {
    container.innerHTML = '<div class="empty-state"><p>尚無資料</p></div>';
    return;
  }

  container.innerHTML = items
    .map((item, index) => {
      const preview = JSON.stringify(item, null, 2);
      const isActive = index === currentIndex ? 'active' : '';
      return `
        <div class="item-card ${isActive}" data-index="${index}">
          <div class="item-index">#${index + 1}</div>
          <pre>${escapeHtml(preview)}</pre>
          <button class="expand-toggle" data-action="toggle">展開</button>
        </div>
      `;
    })
    .join('');

  // Add click handlers
  container.querySelectorAll('.item-card').forEach((card) => {
    const cardElement = card as HTMLElement;

    // Handle expand/collapse toggle
    const toggleBtn = cardElement.querySelector('.expand-toggle');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        cardElement.classList.toggle('expanded');
        toggleBtn.textContent = cardElement.classList.contains('expanded') ? '收起' : '展開';
      });
    }

    // Handle card click to edit
    cardElement.addEventListener('click', (e) => {
      // Don't trigger if clicking the toggle button
      if ((e.target as HTMLElement).classList.contains('expand-toggle')) {
        return;
      }

      const index = parseInt(cardElement.dataset.index || '-1');
      if (index >= 0) {
        state.selectItem(index);
        renderItemsList();
        renderTreeEditor();
      }
    });
  });
}

function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// Tree editor
function getValueType(value: JSONValue): string {
  if (value === null) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
}

function createTreeNode(key: string, value: JSONValue, parent?: TreeNode): TreeNode {
  return {
    key,
    value,
    type: getValueType(value),
    isCollapsed: false,
    parent,
  };
}

function renderTreeEditor() {
  const container = document.getElementById('treeEditor');
  const emptyState = document.getElementById('emptyState');
  const saveBtn = document.getElementById('saveItemBtn');
  const cancelBtn = document.getElementById('cancelEditBtn');

  if (!container || !emptyState || !saveBtn || !cancelBtn) return;

  const editingData = state.getEditingData();

  if (!editingData) {
    container.style.display = 'none';
    emptyState.style.display = 'flex';
    saveBtn.style.display = 'none';
    cancelBtn.style.display = 'none';
    return;
  }

  container.style.display = 'block';
  emptyState.style.display = 'none';
  saveBtn.style.display = 'inline-block';
  cancelBtn.style.display = 'inline-block';

  const rootNode = createTreeNode('root', editingData);
  container.innerHTML = renderTreeNodeHTML(rootNode, true);
  attachTreeEventListeners();
}

function renderTreeNodeHTML(node: TreeNode, isRoot: boolean = false): string {
  const { key, value, type, isCollapsed } = node;

  if (type === 'object' && value !== null) {
    const obj = value as JSONObject;
    const entries = Object.entries(obj);
    const hasChildren = entries.length > 0;
    const toggleIcon = isCollapsed ? '▶' : '▼';

    return `
      <div class="tree-node ${isRoot ? 'root' : ''}" data-key="${escapeHtml(key)}" data-type="object">
        <div class="tree-node-header" draggable="${!isRoot}">
          ${hasChildren ? `<button class="tree-toggle">${toggleIcon}</button>` : '<span style="width: 20px;"></span>'}
          ${!isRoot ? `<span class="tree-key"><input type="text" value="${escapeHtml(key)}" class="key-input" /></span>` : ''}
          <span class="tree-type">{object}</span>
          <div class="tree-actions">
            <button class="add" data-action="add-property">+ 屬性</button>
            ${!isRoot ? '<button class="delete" data-action="delete">刪除</button>' : ''}
          </div>
        </div>
        <div class="tree-children ${isCollapsed ? 'collapsed' : ''}">
          ${entries.map(([k, v]) => renderTreeNodeHTML(createTreeNode(k, v, node), false)).join('')}
        </div>
      </div>
    `;
  }

  if (type === 'array') {
    const arr = value as JSONArray;
    const hasChildren = arr.length > 0;
    const toggleIcon = isCollapsed ? '▶' : '▼';

    return `
      <div class="tree-node" data-key="${escapeHtml(key)}" data-type="array">
        <div class="tree-node-header" draggable="true">
          ${hasChildren ? `<button class="tree-toggle">${toggleIcon}</button>` : '<span style="width: 20px;"></span>'}
          <span class="tree-key"><input type="text" value="${escapeHtml(key)}" class="key-input" /></span>
          <span class="tree-type">[array]</span>
          <div class="tree-actions">
            <button class="add" data-action="add-item">+ 項目</button>
            <button class="delete" data-action="delete">刪除</button>
          </div>
        </div>
        <div class="tree-children ${isCollapsed ? 'collapsed' : ''}">
          ${arr.map((v, i) => renderTreeNodeHTML(createTreeNode(String(i), v, node), false)).join('')}
        </div>
      </div>
    `;
  }

  // Primitive values
  const inputType = type === 'number' ? 'number' : 'text';
  const checked = type === 'boolean' && value === true ? 'checked' : '';

  let valueInput = '';
  if (type === 'boolean') {
    valueInput = `<input type="checkbox" class="value-input" ${checked} />`;
  } else if (type === 'string' && (value as string).length > 50) {
    valueInput = `<textarea class="value-input">${escapeHtml(String(value))}</textarea>`;
  } else {
    valueInput = `<input type="${inputType}" class="value-input" value="${escapeHtml(String(value))}" />`;
  }

  return `
    <div class="tree-node" data-key="${escapeHtml(key)}" data-type="${type}">
      <div class="tree-node-header" draggable="true">
        <span style="width: 20px;"></span>
        <span class="tree-key"><input type="text" value="${escapeHtml(key)}" class="key-input" /></span>
        <span class="tree-value">${valueInput}</span>
        <span class="tree-type">${type}</span>
        <div class="tree-actions">
          <button class="delete" data-action="delete">刪除</button>
        </div>
      </div>
    </div>
  `;
}

function attachTreeEventListeners() {
  const container = document.getElementById('treeEditor');
  if (!container) return;

  // Toggle collapse/expand
  container.querySelectorAll('.tree-toggle').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const nodeHeader = (btn as HTMLElement).closest('.tree-node-header');
      const children = nodeHeader?.nextElementSibling;
      if (children?.classList.contains('tree-children')) {
        children.classList.toggle('collapsed');
        btn.textContent = children.classList.contains('collapsed') ? '▶' : '▼';
      }
    });
  });

  // Handle value changes
  container.querySelectorAll('.value-input').forEach((input) => {
    input.addEventListener('change', () => {
      updateTreeData();
    });
  });

  // Handle key changes
  container.querySelectorAll('.key-input').forEach((input) => {
    input.addEventListener('change', () => {
      updateTreeData();
    });
  });

  // Handle actions (add, delete)
  container.querySelectorAll('[data-action]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const action = (btn as HTMLElement).dataset.action;
      const node = (btn as HTMLElement).closest('.tree-node');

      if (action === 'delete') {
        if (confirm('確定要刪除這個節點嗎？')) {
          node?.remove();
          updateTreeData();
        }
      } else if (action === 'add-property') {
        const key = prompt('輸入屬性名稱:');
        if (key) {
          addProperty(node, key);
        }
      } else if (action === 'add-item') {
        addArrayItem(node);
      }
    });
  });

  // Drag and drop
  attachDragAndDrop();
}

function addProperty(node: Element | null, key: string) {
  if (!node) return;
  const children = node.querySelector('.tree-children');
  if (!children) return;

  const newNode = createTreeNode(key, '');
  const html = renderTreeNodeHTML(newNode);
  children.insertAdjacentHTML('beforeend', html);
  attachTreeEventListeners();
  updateTreeData();
}

function addArrayItem(node: Element | null) {
  if (!node) return;
  const children = node.querySelector('.tree-children');
  if (!children) return;

  const currentItems = children.querySelectorAll('.tree-node');
  const newIndex = currentItems.length;
  const newNode = createTreeNode(String(newIndex), '');
  const html = renderTreeNodeHTML(newNode);
  children.insertAdjacentHTML('beforeend', html);
  attachTreeEventListeners();
  updateTreeData();
}

function attachDragAndDrop() {
  const container = document.getElementById('treeEditor');
  if (!container) return;

  let draggedElement: HTMLElement | null = null;

  container.querySelectorAll('.tree-node-header[draggable="true"]').forEach((header) => {
    header.addEventListener('dragstart', (e) => {
      draggedElement = (e.target as HTMLElement).closest('.tree-node');
      if (draggedElement) {
        draggedElement.classList.add('dragging');
      }
    });

    header.addEventListener('dragend', () => {
      if (draggedElement) {
        draggedElement.classList.remove('dragging');
        draggedElement = null;
      }
      container.querySelectorAll('.drag-over').forEach((el) => {
        el.classList.remove('drag-over');
      });
    });

    header.addEventListener('dragover', (e) => {
      e.preventDefault();
      const target = (e.target as HTMLElement).closest('.tree-node-header');
      if (target && draggedElement) {
        const targetNode = target.closest('.tree-node');
        if (targetNode !== draggedElement) {
          target.classList.add('drag-over');
        }
      }
    });

    header.addEventListener('dragleave', (e) => {
      const target = (e.target as HTMLElement).closest('.tree-node-header');
      if (target) {
        target.classList.remove('drag-over');
      }
    });

    header.addEventListener('drop', (e) => {
      e.preventDefault();
      const target = (e.target as HTMLElement).closest('.tree-node-header');
      if (target && draggedElement) {
        const targetNode = target.closest('.tree-node');
        const draggedParent = draggedElement.parentElement;
        const targetParent = targetNode?.parentElement;

        if (targetNode && targetNode !== draggedElement && draggedParent === targetParent) {
          const targetRect = target.getBoundingClientRect();
          const dropY = e.clientY;
          const targetMiddle = targetRect.top + targetRect.height / 2;

          if (dropY < targetMiddle) {
            targetNode.parentElement?.insertBefore(draggedElement, targetNode);
          } else {
            targetNode.parentElement?.insertBefore(draggedElement, targetNode.nextSibling);
          }

          updateTreeData();
        }
      }
    });
  });
}

function updateTreeData() {
  const container = document.getElementById('treeEditor');
  if (!container) return;

  const rootNode = container.querySelector('.tree-node.root');
  if (!rootNode) return;

  const newData = parseTreeNode(rootNode);
  state.updateEditingData(newData as JSONObject);
}

function parseTreeNode(element: Element): JSONValue {
  const type = element.getAttribute('data-type');

  if (type === 'object') {
    const obj: JSONObject = {};
    const children = element.querySelector('.tree-children');
    if (children) {
      children.querySelectorAll(':scope > .tree-node').forEach((child) => {
        const key = (child.querySelector('.key-input') as HTMLInputElement)?.value || '';
        obj[key] = parseTreeNode(child);
      });
    }
    return obj;
  }

  if (type === 'array') {
    const arr: JSONArray = [];
    const children = element.querySelector('.tree-children');
    if (children) {
      children.querySelectorAll(':scope > .tree-node').forEach((child) => {
        arr.push(parseTreeNode(child));
      });
    }
    return arr;
  }

  // Primitive values
  const valueInput = element.querySelector('.value-input') as HTMLInputElement | HTMLTextAreaElement;
  if (!valueInput) return null;

  if (type === 'boolean') {
    return (valueInput as HTMLInputElement).checked;
  }

  if (type === 'number') {
    return parseFloat(valueInput.value) || 0;
  }

  if (type === 'null') {
    return null;
  }

  return valueInput.value;
}

// Event handlers
function setupEventListeners() {
  const parseBtn = document.getElementById('parseBtn');
  const sortAscBtn = document.getElementById('sortAscBtn');
  const sortDescBtn = document.getElementById('sortDescBtn');
  const saveItemBtn = document.getElementById('saveItemBtn');
  const cancelEditBtn = document.getElementById('cancelEditBtn');
  const exportBtn = document.getElementById('exportBtn');

  parseBtn?.addEventListener('click', () => {
    const input = document.getElementById('jsonlInput') as HTMLTextAreaElement;
    if (!input) return;

    const items = parseJSONL(input.value);
    state.setItems(items);
    renderItemsList();

    if (items.length > 0) {
      input.value = '';
    }
  });

  sortAscBtn?.addEventListener('click', () => {
    state.sortItems(true);
    renderItemsList();
    if (state.getCurrentIndex() >= 0) {
      renderTreeEditor();
    }
  });

  sortDescBtn?.addEventListener('click', () => {
    state.sortItems(false);
    renderItemsList();
    if (state.getCurrentIndex() >= 0) {
      renderTreeEditor();
    }
  });

  saveItemBtn?.addEventListener('click', () => {
    state.saveCurrentEdit();
    renderItemsList();
    alert('儲存成功！');
  });

  cancelEditBtn?.addEventListener('click', () => {
    if (confirm('確定要取消編輯嗎？所有未儲存的變更將會遺失。')) {
      state.cancelEdit();
      renderItemsList();
      renderTreeEditor();
    }
  });

  exportBtn?.addEventListener('click', () => {
    const jsonl = state.exportJSONL();
    if (!jsonl) {
      alert('沒有資料可以匯出');
      return;
    }

    // Copy to clipboard
    navigator.clipboard.writeText(jsonl).then(() => {
      alert('JSONL 已複製到剪貼簿！');
    }).catch(() => {
      // Fallback: show in dialog
      const textarea = document.createElement('textarea');
      textarea.value = jsonl;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      alert('JSONL 已複製到剪貼簿！');
    });
  });
}

// Initialize
function init() {
  setupEventListeners();
  renderItemsList();
  renderTreeEditor();
}

// Start the app
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
