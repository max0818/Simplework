class ToolManager {
	static isInit = false;

	static init() {
		if (this.isInit) return;
		this.isInit = true;

		log('=== Инициализация ToolManager... ===');

		this.initGUI();
		this.initControls();
		
		log('=== ToolManager инициализирован ===');
	}

	static initGUI() {
		log('Инициализация окружения...');

		const temp = document.createElement('section');
		temp.innerHTML = `
			<header class="glass">
				<span>
					<div><img src="${this.getIcon()}" alt="${document.title}"></div>
					<h2>${document.title}</h2>
				</span>
			</header>
			<main>
				<div>
					<div id="pined-list"></div>
					<div id="item-list"></div>
				</div>
			</main>
		`;

		const about = temp.querySelector('span');
		this.pinedList = temp.querySelector('#pined-list');
		this.itemList = temp.querySelector('#item-list');

		about.onclick = () => alert(`
${document.title}

© ${new Date().getFullYear()} max0818`);

		document.body.appendChild(temp);

		log('Окружение инициализировано');
	}

	static getIcon() {
		const link = document.querySelector('link[rel="icon"]');
		return link ? link.href : '';
	}

	static initControls() {
		log('Инициализация управления...');

		const temp = document.createElement('div');
		temp.classList.add('controls');
		temp.innerHTML = `
			<button>📥</button>
			<button>+</button>
		`;

		const buttons = temp.querySelectorAll('button');
		
		this.importBtn = buttons[0];
		this.addBtn = buttons[1];

		document.body.appendChild(temp);

		log('Управление инициализировано');
	}

	static add(title) {
		new ItemList(title);
	}
}

class ItemList {
	constructor(title) {
		if (!title) return;

		this.pin = false;
		this.title = title;
		this.createItem();
	}

	createItem() {
		if (!ToolManager.isInit) return;

		log(`Добавление пункта "${this.title}"...`);

		this.item = document.createElement('article');
		this.item.innerHTML = `
			<h3>${Main.escapeHTML(this.title)}</h3>
			<div class="item-options">
				<button>📌</button>
				<button title="Переименовать">✏️</button>
				<button title="Экспорт">📤</button>
				<button title="Удалить">🗑️</button>
			</div>
		`;

		const buttons = this.item.querySelectorAll('button');

		this.pinBtn = buttons[0];
		this.renameBtn = buttons[1];
		this.exportBtn = buttons[2];
		this.removeBtn = buttons[3];

		this.pinBtn.onclick = () => this.changePinItem();
		this.renameBtn.onclick = () => this.renameItem();
		this.exportBtn.onclick = () => this.exportItem();
		this.removeBtn.onclick = () => this.removeItem();

		ToolManager.itemList.appendChild(this.item);

		log(`Пункт "${this.title}" был добавлен`);
	}

	changePinItem() {
		log(`Вызов changePinItem для "${this.title}"`);

		this.pin = !this.pin;

		if (this.pin) ToolManager.pinedList.appendChild(this.item);
		else ToolManager.itemList.appendChild(this.item);
	}

	renameItem() {
		alert('WIP');
	}

	exportItem() {
		alert('WIP');
	}

	removeItem() {
		log(`Удаление пункта "${this.title}"`);

		this.item.remove();
	}
}

class ItemModal {
	constructor() {}
}

ToolManager.init();

ToolManager.add('67');
ToolManager.add('89');
