class IdManager {
	static count = 0;

	static init(itemObj) {
		const temp = itemObj.value;

		if (temp.length > 0) this.count = temp[0];
		else itemObj.value = [this.count, [], []];

		this.itemObj = itemObj;
	}

	static getNewId() {
		this.count++;

		const temp = this.itemObj.value;
		temp[0] = this.count;
		this.itemObj.value = temp;

		return this.count;
	}
}

class Task {
	constructor(itemObj, listInPr, listDone, count, title, id, isDone) {
		if (
			!itemObj ||
			!listInPr ||
			!listDone ||
			!count ||
			!title
		) return;

		this.itemObj = itemObj;
		this.listInPr = listInPr;
		this.listDone = listDone;
		this.count = count;

		this.id = id ?? IdManager.getNewId();
		this.title = title;
		this.isDone = isDone;

		this.init();
	}

	save() {
		const temp = this.itemObj.value;

		temp[this.isDone ? 2 : 1].push({
			id: this.id,
			title: this.title
		});

		this.itemObj.value = temp;
	}
	
	removeSave() {
		const temp = this.itemObj.value;

		const i = this.isDone ? 2 : 1;
		temp[i] = temp[i].filter(t => t.id !== this.id);

		this.itemObj.value = temp;
	}

	init() {
		this.elem = document.createElement('div');
		this.elem.classList.add('task');
		this.elem.innerHTML = `
			<div>
				<button class="task-btn"></button>
			</div>
			<div class="task-title">
				<span class="task-title-value">${Main.escapeHTML(this.title)}</span>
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

		this.taskBtn.onclick = () => {this.isDone ? this.inPr() : this.done()};
		this.taskRemove.onclick = () => this.remove();

		if (this.isDone) this.listDone.prepend(this.elem);
		else this.listInPr.prepend(this.elem);

		this.updateCount();
	}

	done() {
		this.removeSave();
		this.isDone = true;
		this.save();
		this.listDone.prepend(this.elem);
		this.taskBtn.onclick = () => this.inPr();
		this.updateCount();
	}

	inPr() {
		this.removeSave();
		this.isDone = false;
		this.save();
		this.listInPr.prepend(this.elem);
		this.taskBtn.onclick = () => this.done();
		this.updateCount();
	}

	changeTitle(title = 'Введите новое название задачи', defaultValue = this.title) {
		new ModalPrompt(title, e => {
			if (e) {
				this.title = e;
				this.titleElem.textContent = e;

				const temp = this.itemObj.value;

				const item = temp[this.isDone ? 2 : 1].find(i => i.id === this.id);
				if (item) item.title = e;

				this.itemObj.value = temp;
			} else if (e?.length < 1) {
				this.changeTitle('Название не может быть пустым\n\nВведите новое название задачи', defaultValue);
			}
		}, defaultValue);
	}

	updateCount() {
		const temp = this.itemObj.value[2];
		this.count.textContent = temp.length || 0;
	}

	remove() {
		new ModalConfirm(`Вы точно хотите удалить задачу "${this.title}"?`, e => {
			if (!e) return;
			this.removeSave();
			this.elem.remove();
			this.updateCount();
		}, true);
	}

	static init(itemObj, listInPr, listDone, count) {
		const temp = itemObj.value;

		if (temp.length > 0) {
			temp[1].forEach(e => new Task(itemObj, listInPr, listDone, count, e.title, e.id));
			temp[2].forEach(e => new Task(itemObj, listInPr, listDone, count, e.title, e.id, true));
		} else itemObj.value = [IdManager.count, [], []];
	}

	static addTask(itemObj, listInPr, listDone, count, title = 'Введите название задачи') {
		new ModalPrompt(title, e => {
			if (e) new Task(itemObj, listInPr, listDone, count, e).save();
			else if (e?.length < 1) {
				this.addTask(itemObj, listInPr, listDone, count, 'Название задачи не может быть пустым\n\nВведите название задачи');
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

	IdManager.init(e.itemObj);

	Task.init(e.itemObj, listInPr, listDone, countSpan);

	addBtn.onclick = () => Task.addTask(e.itemObj, listInPr, listDone, countSpan);
};
