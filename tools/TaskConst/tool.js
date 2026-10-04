class Task {
	constructor(listInPr, listDone, title) {
		if (
			!listInPr ||
			!listDone ||
			!title
		) return;

		this.listInPr = listInPr;
		this.listDone = listDone;
		this.title = title;

		this.changeTitleListeners = [];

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

		this.taskBtn.onclick = () => this.done();
		this.taskRemove.onclick = () => this.remove();

		this.listInPr.prepend(this.elem);
	}

	done() {
		this.listDone.prepend(this.elem);
		this.taskBtn.onclick = () => this.inPr();
	}

	inPr() {
		this.listInPr.prepend(this.elem);
		this.taskBtn.onclick = () => this.done();
	}

	changeTitle(title = 'Введите новое название задачи') {
		new ModalPrompt(title, e => {
			if (e) {
				this.title = e;
				this.titleElem.textContent = e;
			} else if (e?.length < 1) {
				this.changeTitle('Название не может быть пустым\n\nВведите новое название задачи');
			}
		});
	}

	remove() {
		new ModalConfirm(`Вы точно хотите удалить задачу "${this.title}"?`, e => {
			if (e) this.elem.remove();
		}, true);
	}

	onChangeTitle(callback) {
		if (!callback) return;
		this.changeTitleListeners.push(callback);
	}

	static addTask(listInPr, listDone, title = 'Введите задачу') {
		new ModalPrompt(title, e => {
			if (e) new Task(listInPr, listDone, e);
			else if (e?.length < 1) {
				this.addTask(listInPr, listDone, 'Задача не может быть пустой\n\nВведите задачу');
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
	const addBtn = e.main.querySelector('.addBtn');

	addBtn.onclick = () => Task.addTask(listInPr, listDone);
};
