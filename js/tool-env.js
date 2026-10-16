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
				<span title="${document.title}">
					<div><img src="${this.getIcon()}" alt="${document.title}"></div>
					<h2>${document.title}</h2>
				</span>
			</header>
			<main>
				<div>
					<div id="pinned-list"></div>
					<hr>
					<div id="item-list"></div>
				</div>
			</main>
		`;

		const about = temp.querySelector('span');
		this.pinnedList = temp.querySelector('#pinned-list');
		this.itemList = temp.querySelector('#item-list');

		about.onclick = () => new ModalAlert(`${document.title}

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
			<button title="Импорт">📥</button>
			<button title="Добавить">+</button>
		`;

		const buttons = temp.querySelectorAll('button');
		
		this.importBtn = buttons[0];
		this.addBtn = buttons[1];

		this.addBtn.onclick = () => this.create();

		document.body.appendChild(temp);

		log('--- Управление инициализировано ---');
	}

	static add(title) {
		new ItemList(new ItemSystem(title, true));
	}

	static set(title) {
		new ItemList(new ItemSystem(title));
	}

	static create(title = 'Введите название пункта', defaultValue = '') {
		new ModalPrompt(title, e => {
			if (e) {
				if (ItemSystem.getObj(e)) {
					this.create('Пункт с данным названием уже существует', e);
				} else this.set(e);
			} else if (e?.length < 1) {
				this.create('Название не должно быть пустым!');
			}
		}, defaultValue);
	}
}


// === Пункты ===

// Система
class ItemSystem {
	constructor(title, isGet = false) {
		if (!title) return;
		if (isGet) this.get(title);
		else this.set(title);
		this.titleChangeListeners = [];
		this.removeListeners = [];
	}

	set(title) {
		if (ItemSystem.getObj(title)) {
			const msg = `Пункт "${title}" уже существует`;
			error(msg);
			new ModalAlert(msg);
			return;
		}

		this.obj = {
			title,
			pinned: false,
			value: []
		};

		const tempList = Main.loadObj(ToolManager.title);
		tempList.push(this.obj);
		Main.saveObj(ToolManager.title, tempList);
	}

	get(title) {
		const temp = ItemSystem.getObj(title, true);
		if (temp) this.obj = temp;
	}

	setter(prop, newValue) {
		if (!this.obj) return;
		const temp = ItemSystem.setProp(this.title, prop, newValue);
		if (temp) this.obj[prop] = ItemSystem.getObj(this.title, true)[prop];
	}

	set title(newTitle) {
		const tempTitle = newTitle + '';
		if (!tempTitle) return;

		const temp = ItemSystem.setProp(this.title, 'title', tempTitle);
		if (temp) this.obj.title = ItemSystem.getObj(tempTitle, true).title;

		this.titleChangeListeners.forEach(callback => callback(newTitle));
	}

	set pinned(pinned) {
		this.setter('pinned', pinned);
	}

	set value(value) {
		this.setter('value', value);
	}

	get title() {
		return this.obj.title;
	}

	get pinned() {
		return this.obj.pinned;
	}

	get value() {
		return this.obj.value;
	}

	remove() {
		let tempList = Main.loadObj(ToolManager.title);

		for (let i = 0; i < tempList.length; i++) {
			if (tempList[i].title === this.title) {
				tempList = Utils.removeItemInArray(tempList, i);
				Main.saveObj(ToolManager.title, tempList);
				this.removeListeners.forEach(callback => callback());
				return true;
			}
		}

		error(`Пункт "${this.title}" не найден`);
	}

	onTitleChange(callback) {
		if (!callback) return;
		this.titleChangeListeners.push(callback);
	}

	onRemove(callback) {
		if (!callback) return;
		this.removeListeners.push(callback);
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

		for (let item of tempList) {
			ToolManager.add(item.title);
		}

		log('--- Список пунктов был инициализирован ---');
	}

	static setProp(title, prop, value) {
		const temp = this.getObj(title, true);
		if (!temp) return;
		temp[prop] = value;
		return this.setObj(title, temp);
	}

	static setObj(title, obj) {
		const tempList = Main.loadObj(ToolManager.title);

		if (tempList.length > 0) {
			for (let i = 0; i < tempList.length; i++) {
				if (tempList[i].title === title) {
					tempList[i] = obj;
					Main.saveObj(ToolManager.title, tempList);
					return true;
				}
			}
		}

		error(`Пункт "${title}" не найден`);
	}

	static getObj(title, err = false) {
		const tempList = Main.loadObj(ToolManager.title);

		if (tempList.length > 0) {
			for (let i = 0; i < tempList.length; i++) {
				if (tempList[i].title === title) return tempList[i];
			}
		}

		if (err) error(`Пункт "${title}" не найден`);
	}
}

// Визуал
class ItemList {
	constructor(obj) {
		if (!obj) return;

		this.itemObj = obj;
		if (!this.itemObj.obj) return;

		this.itemObj.title;
		this.createItem();
	}

	createItem() {
		if (!ToolManager.isInit) return;

		log(`Добавление пункта "${this.itemObj.title}"...`);

		this.item = document.createElement('article');
		this.item.innerHTML = `
			<h3 title="${Utils.escapeHTML(this.itemObj.title)}">${Utils.escapeHTML(this.itemObj.title)}</h3>
			<div class="item-options option-buttons">
				<button>📌</button>
				<button title="Переименовать">✏️</button>
				<button title="Экспорт">📤</button>
				<button title="Удалить">🗑️</button>
			</div>
		`;

		this.item.onclick = () => new Board(this.itemObj, buttons);

		this.h3 = this.item.querySelector('h3');
		const buttons = this.item.querySelectorAll('button');

		this.pinBtn = buttons[0];
		this.renameBtn = buttons[1];
		this.exportBtn = buttons[2];
		this.removeBtn = buttons[3];

		this.pinBtn.onclick = () => this.changePinItem();
		this.renameBtn.onclick = () => this.renameItem();
		this.exportBtn.onclick = () => this.exportItem();
		this.removeBtn.onclick = () => this.removeItem();

		this.itemObj.onTitleChange(e => {
			this.h3.textContent = e;
			this.h3.title = e;
		});

		for (let i of buttons) {
			const temp = i.onclick;
			i.onclick = e => {
				e?.stopPropagation();
				temp();
			};
		}

		this.changePinComp();

		log(`Пункт "${this.itemObj.title}" был добавлен`);
	}

	changePinItem() {
		log(`Вызов changePinItem для "${this.itemObj.title}"`);
		this.itemObj.pinned = !this.itemObj.pinned;
		this.changePinComp();
	}

	changePinComp() {
		if (this.itemObj.pinned) ToolManager.pinnedList.appendChild(this.item);
		else ToolManager.itemList.appendChild(this.item);
	}

	renameItem(title = 'Введите новое название', defaultValue = this.itemObj.title) {
		new ModalPrompt(title, e => {
			if (e) {
				if (ItemSystem.getObj(e)) {
					this.renameItem('Пункт с данным названием уже существует.\n\nВведите название пункта', e);
				} else this.itemObj.title = e;
			} else if (e?.length < 1) {
				this.renameItem('Название пункта не может быть пустым.\n\nВведите другое название пункта');
			} 
		}, defaultValue);
	}

	exportItem() {
		new ModalAlert('Экспорт - WIP');
	}

	removeItem() {
		new ModalConfirm(`Вы точно хотите удалить пункт "${this.itemObj.title}"?`, e => {
			if (e) {
				log(`Удаление пункта "${this.itemObj.title}"`);
				this.item.remove();
				this.itemObj.remove();
			}
		}, true);
	}
}


// === Overlay ===

class Overlay {
	constructor() {
		log('=== Overlay: инициализация... ===');

		this.initOverlay();

		log('=== Overlay: готов ===');
	}

	initOverlay() {
		log('Overlay: создание тела...');

		this.overlayBody = document.createElement('div');
		this.overlayBody.classList.add('overlay-body');
		document.body.appendChild(this.overlayBody);

		log('Overlay: тело готово');
	}

	check() {
		return this.overlayBody;
	}
}

// --- Модальные окна ---

class Modal extends Overlay {
	static isOpened = false;

	constructor() {
		if (Modal.isOpened) return;
		Modal.isOpened = true;

		super();

		log('Открытие модального окна...');

		this.initGUI();

		log('Модальное окно было открыто');
	}

	initGUI() {
		log('Инициализация интерфейса модального окна...');

		this.overlayBody.classList.add('modal');
		this.overlayBody.innerHTML = `
			<div class="modal-window"></div>
		`;

		this.modalWindow = this.overlayBody.querySelector('.modal-window');

		log('Интерфейс модального окна инициализирован');
	}

	close() {
		log('Закрытие модального окна');
		this.overlayBody.remove();
		Modal.isOpened = false;
	}
}

// Сообщение
class ModalAlert extends Modal {
	constructor(title = '', callback = () => {}) {
		super();

		if (!this.check()) return;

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

		if (!this.check()) return;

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

		this.noBtn = buttons[0];
		this.yesBtn = buttons[1];

		this.modalTitle.innerText = this.title;

		this.noBtn.onclick = () => this.close();
		this.yesBtn.onclick = () => this.close(true);

		log('Модальный выбор инициализирован');
	}

	getButtons() {
		if (this.isYesNo) return ['Нет', 'Да'];
		return ['Отмена', 'OK'];
	}

	close(e = false) {
		super.close();
		this.callback(e);
	}
}

// Ввод
class ModalPrompt extends Modal {
	constructor(title = '', callback = () => {}, defaultValue = '') {
		super();

		if (!this.check()) return;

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
				<button>Отмена</button>
				<button>Ввод</button>
			</div>
		`;

		this.modalTitle = this.modalWindow.querySelector('.modal-title');
		this.input = this.modalWindow.querySelector('input');
		const buttons = this.modalWindow.querySelectorAll('button');

		this.input.value = this.defaultValue;

		this.cancelBtn = buttons[0];
		this.okBtn = buttons[1];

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

// --- Board: взаимодействие с содержимым пунктов ---

class Board extends Overlay {
	static isOpened = false;
	static content = ``;
	static onInit = () => {};

	constructor(obj, buttons) {
		if (
			Board.isOpened ||
			!obj || !buttons
		) return;
		Board.isOpened = true;

		super();

		log('--- Board: инициализация ---');

		this.itemObj = obj;
		this.buttons = buttons;
		this.initGUI();

		log('--- Board: готов ---');
	}

	initGUI() {
		log('Board: инициализация окружения пункта...');

		this.overlayBody.classList.add('board');
		this.overlayBody.innerHTML = `
			<header class="board-header option-buttons">
				<div>
					<h2 class="board-title" title="${Utils.escapeHTML(this.itemObj.title)}">${Utils.escapeHTML(this.itemObj.title)}</h2>
				</div>
				<div>
					<button class="board-close">❌</button>
				</div>
			</header>
			<main class="board-main">
				<div class="board-content">${Board.content}</div>
			</main>
			<div class="board-options option-buttons">
				<button class="pinBtn">📌</button>
				<button class="renameBtn" title="Переименовать">✏️</button>
				<button class="exportBtn" title="Экспорт">📤</button>
				<button class="removeBtn" title="Удалить">🗑️</button>
			</div>
		`;

		const title = this.overlayBody.querySelector('.board-title');
		const closeBtn = this.overlayBody.querySelector('.board-close');
		const pinBtn = this.overlayBody.querySelector('.pinBtn');
		const renameBtn = this.overlayBody.querySelector('.renameBtn');
		const exportBtn = this.overlayBody.querySelector('.exportBtn');
		const removeBtn = this.overlayBody.querySelector('.removeBtn');

		this.parent = this.overlayBody.querySelector('.board-main');
		this.main = this.overlayBody.querySelector('.board-content');

		closeBtn.onclick = () => this.close();

		pinBtn.onclick = this.buttons[0].onclick;
		renameBtn.onclick = this.buttons[1].onclick;
		exportBtn.onclick = this.buttons[2].onclick;
		removeBtn.onclick = this.buttons[3].onclick;

		this.itemObj.onTitleChange(e => {
			title.textContent = e;
			title.title = e;
		});
		this.itemObj.onRemove(() => this.close());

		Board.onInit({
			itemObj: this.itemObj,
			parent: this.parent,
			main: this.main
		});

		log('Board: окружение пункта готово');
	}

	close() {
		log('Board: закрытие');
		this.overlayBody.remove();
		Board.isOpened = false;
	}
}


ToolManager.init(); // Инициализация
