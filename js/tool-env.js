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
				<div><img src="${this.getIcon()}" alt="${document.title}"></div>
				<h2>${document.title}</h2>
			</header>
			<main>
				<div>
					<div id="pined"></div>
					<div id="item-list"></div>
				</div>
			</main>
		`;

		this.pined = temp.querySelector('#pined');
		this.itemList = temp.querySelector('#item-list');

		document.body.appendChild(temp);

		log('Окружение инициализировано');
	}

	static getIcon() {
		const link = document.querySelector('link[rel="icon"]');
		return link.href;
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

	static add(title, p = false) {
		new ItemList(title, p);
	}
}

class ItemList {
	constructor(title, p = false) {
		if (!title) return;

		this.title = title;
		this.p = p;
		this.createItem();
	}

	createItem() {
		if (!ToolManager.isInit) return;

		log(`Добавление пункта "${this.title}"...`);

		this.item = document.createElement('article');
		this.item.innerHTML = `
			<h3>${this.title}</h3>
			<div></div>
		`;

		if (this.p) ToolManager.pined.appendChild(this.item);
		else ToolManager.itemList.appendChild(this.item);

		log(`Пункт "${this.title}" был добавлен`);
	}
}

class ItemModal {
	constructor() {}
}

ToolManager.init();

//ToolManager.add('67', true);
ToolManager.add('67', true);

//ToolManager.add('67');
//ToolManager.add('67');
