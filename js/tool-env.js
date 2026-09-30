// === Управление инструментом ===

class ToolManager {
	static isInit = false;
	static title = document.title;

	static init() {
		if (this.isInit) return;
		this.isInit = true;

		log('=== Инициализация ToolManager... ===');

		this.initGUI();
		this.initControls();
		ItemSystem.init();
		
		log('=== ToolManager инициализирован ===');
	}

	static initGUI() {
		log('--- Инициализация окружения... ---');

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

© 2026 max0818`);

		document.body.appendChild(temp);

		log('--- Окружение инициализировано ---');
	}

	static getIcon() {
		const link = document.querySelector('link[rel="icon"]');
		return link ? link.href : '';
	}

	static initControls() {
		log('--- Инициализация управления... ---');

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

		log('--- Управление инициализировано ---');
	}

	static add(title) {
		new ItemList(title);
	}
}


// === Пункты: система ===

class ItemSystem {
	constructor(title = '') {
		if (!title) return;

		const temp = {
			title,
			pinned: false,
			value: []
		};
	}

	static init() {
		const tempList = Main.loadObj(ToolManager.title);

		log(`--- Инициализация списка пунктов ${ToolManager.title}... ---`);

		if (!tempList) {
			log('Список пунктов не обнаружен. Создание нового списка...');
			Main.saveObj(ToolManager.title, []);
			log('Новый список пунктов был создан');
			return;
		}

		log('--- Список пунктов был инициализирован ---');
	}

	static checkTitle(title) {
		const tempList = Main.loadObj(ToolManager.title);

		
	}
}


// === Пункты: визуал ===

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
		new ModalAlert('Переименование - WIP');
	}

	exportItem() {
		new ModalAlert('Экспорт - WIP');
	}

	removeItem() {
		new ModalConfirm(`Вы точно хотите удалить пункт "${this.title}"?`, e => {
			if (e) {
				log(`Удаление пункта "${this.title}"`);
				this.item.remove();
			}
		}, true);
	}
}


// === Модальные окна ===

class Modal {
	static isOpened = false;

	constructor() {
		if (Modal.isOpened) return;
		Modal.isOpened = true;

		log('Открытие модального окна...');

		this.initGUI();

		log('Модальное окно было открыто');
	}

	initGUI() {
		log('Инициализация интерфейса модального окна...');

		this.modalBody = document.createElement('div');
		this.modalBody.classList.add('modal-body');
		this.modalBody.innerHTML = `
			<div class="modal-window"></div>
		`;

		this.modalWindow = this.modalBody.querySelector('.modal-window');

		document.body.appendChild(this.modalBody);

		log('Интерфейс модального окна инициализирован');
	}

	close() {
		log('Закрытие модального окна');
		this.modalBody.remove();
		Modal.isOpened = false;
	}
}

// Сообщение
class ModalAlert extends Modal {
	constructor(title = '', callback = () => {}) {
		super();

		if (!this.modalBody) return;

		this.modalWindow.classList.add('modal-buttons');
		this.title = title;
		this.callback = callback;
		this.initAlert();
	}

	initAlert() {
		log('Инициализация модального сообщения...');

		this.modalWindow.innerHTML = `
			<div class="modal-title"></div>
			<div class="modal-options">
				<button>OK</button>
			</div>
		`;

		this.modalTitle = this.modalWindow.querySelector('.modal-title');
		this.okBtn = this.modalWindow.querySelector('button');

		this.modalTitle.innerText = this.title;
		this.okBtn.onclick = () => this.close();

		log('Модальное сообщение инициализировано');
	}

	close() {
		super.close();
		this.callback();
	}
}

// Выбор
class ModalConfirm extends Modal {
	constructor(title = '', callback = () => {}, isYesNo = false) {
		super();

		if (!this.modalBody) return;

		this.modalWindow.classList.add('modal-buttons');
		this.title = title;
		this.callback = callback;
		this.isYesNo = isYesNo;
		this.initConfirm();
	}

	initConfirm() {
		log('Инициализация модального выбора...');

		const buttonsArr = this.getButtons();

		this.modalWindow.innerHTML = `
			<div class="modal-title"></div>
			<div class="modal-options">
				<button>${buttonsArr[0]}</button>
				<button>${buttonsArr[1]}</button>
			</div>
		`;

		this.modalTitle = this.modalWindow.querySelector('.modal-title');
		const buttons = this.modalWindow.querySelectorAll('button');

		this.yesBtn = buttons[0];
		this.noBtn = buttons[1];

		this.modalTitle.innerText = this.title;

		this.yesBtn.onclick = () => this.close(true);
		this.noBtn.onclick = () => this.close(false);

		log('Модальный выбор инициализирован');
	}

	getButtons() {
		if (this.isYesNo) return ['Да', 'Нет'];
		return ['OK', 'Отмена'];
	}

	close(e) {
		super.close();
		this.callback(e);
	}
}

// Ввод
class ModalPrompt extends Modal {
	constructor(title = '', callback = () => {}, defaultValue = '') {
		super();

		if (!this.modalBody) return;

		this.modalWindow.classList.add('modal-prompt');
		this.title = title;
		this.callback = callback;
		this.defaultValue = defaultValue;
		this.initPrompt();
	}

	initPrompt() {
		log('Инициализация модального ввода...');

		this.modalWindow.innerHTML = `
			<div class="modal-title"></div>
			<div class="modal-input">
				<input autofocus>
			</div>
			<div class="modal-options">
				<button>Ввод</button>
				<button>Отмена</button>
			</div>
		`;

		this.modalTitle = this.modalWindow.querySelector('.modal-title');
		this.input = this.modalWindow.querySelector('input');
		const buttons = this.modalWindow.querySelectorAll('button');

		this.input.value = this.defaultValue;

		this.okBtn = buttons[0];
		this.cancelBtn = buttons[1];

		this.modalTitle.innerText = this.title;

		this.okBtn.onclick = () => this.close(this.input.value);
		this.cancelBtn.onclick = () => this.close(false);

		this.input.onkeydown = e => {
			if (e.key === 'Enter') {
				e.preventDefault();
				this.okBtn.click();
			}
		};

		log('Модальный ввод инициализирован');
	}

	close(e) {
		super.close();
		this.callback(e);
	}
}


ToolManager.init(); // Инициализация


// Тест

ToolManager.add('67');
ToolManager.add('89');
ToolManager.add('67');
