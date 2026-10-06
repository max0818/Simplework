class IdManager {
	static idList = [];

	constructor() {
		this.id = IdManager.getNewId();
		this.index = IdManager.add(this.id);
	}

	remove() {
		IdManager.remove(this.index);
	}

	static init(itemObj) {
		this.itemObj = itemObj;

		if (this.itemObj.value.length === 0) {
			this.itemObj.value = [[]];
		} else this.idList = this.itemObj.value[0];
	}

	static getNewId() {
		let id = 0;

		while (id === this.idList[id]) {
			++id;
		}

		return id;
	}

	static add(id) {
		this.idList.push(id);
		return this.idList.length - 1;
	}

	static remove(index) {
		this.idList = Main.removeItemInArray(this.idList, index);
	}
}

class Task {
	constructor(listInPr, listDone, count, title) {
		if (
			!listInPr ||
			!listDone ||
			!count ||
			!title
		) return;

		this.listInPr = listInPr;
		this.listDone = listDone;
		this.count = count;

		this.idm = new IdManager();

		this.obj = {
			title,
			id: this.idm.id
		};

		this.init();
	}

	init() {
		this.elem = document.createElement('div');
		this.elem.classList.add('task');
		this.elem.innerHTML = `
			<div>
				<button class="task-btn"></button>
			</div>
			<div class="task-title">
				<span class="task-title-value">${Main.escapeHTML(this.obj.title)}</span>
			</div>
			<div class="option-buttons">
				<button class="task-remove">🗑️</button>
			</div>
		`;

		const buttons = this.elem.querySelectorAll('button');
		this.titleDiv = this.elem.querySelector('.task-title');
		this.titleElem = this.elem.querySelector('.task-title-value');

		this.titleDiv.onclick = () => this.changeTitle();

		this.taskBtn = buttons[0];
		this.taskRemove = buttons[1];

		this.taskBtn.onclick = () => this.done();
		this.taskRemove.onclick = () => this.remove();

		this.listInPr.prepend(this.elem);
	}

	done() {
		this.listDone.prepend(this.elem);
		this.taskBtn.onclick = () => this.inPr();
		this.updateCount();
	}

	inPr() {
		this.listInPr.prepend(this.elem);
		this.taskBtn.onclick = () => this.done();
		this.updateCount();
	}

	changeTitle(title = 'Введите новое название задачи', defaultValue = this.obj.title) {
		new ModalPrompt(title, e => {
			if (e) {
				this.obj.title = e;
				this.titleElem.textContent = e;
			} else if (e?.length < 1) {
				this.changeTitle('Название не может быть пустым\n\nВведите новое название задачи', defaultValue);
			}
		}, defaultValue);
	}

	updateCount() {
		this.count.textContent = this.listDone.getElementsByClassName('task').length || 0;
	}

	remove() {
		new ModalConfirm(`Вы точно хотите удалить задачу "${this.obj.title}"?`, e => {
			if (e) {
				this.elem.remove();
				this.idm.remove();
			}
		}, true);
	}

	static addTask(listInPr, listDone, count, title = 'Введите задачу') {
		new ModalPrompt(title, e => {
			if (e) new Task(listInPr, listDone, count, e);
			else if (e?.length < 1) {
				this.addTask(listInPr, listDone, count, 'Задача не может быть пустой\n\nВведите задачу');
			}
		});
	}
}

Board.content = `
	<div class="glass list list-inPr"></div>
	<details class="glass list">
		<summary>
			<span>Выполненные</span>
			<span class="count">0</span>
		</summary>
		<div class="list-done"></div>
	</details>
	<div class="controls"><button class="addBtn">+</button></div>
`;
Board.onInit = e => {
	const listInPr = e.main.querySelector('.list-inPr');
	const listDone = e.main.querySelector('.list-done');
	const countSpan = e.main.querySelector('.count');
	const addBtn = e.main.querySelector('.addBtn');

	addBtn.onclick = () => Task.addTask(listInPr, listDone, countSpan);
};
