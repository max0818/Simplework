class LogManager {
	constructor(itemObj) {
		this.itemObj = itemObj;
		this.init();
	}

	init() {
		let temp = this.itemObj.value;

		if (temp.length < 1) {
			temp = [1, []];
			this.itemObj.value = temp;
		}
	}

	newNum() {
		const temp = this.itemObj.value;
		const num = temp[0]++;
		this.itemObj.value = temp;
		return num;
	}

	add(item) {
		const temp = this.itemObj.value;

		temp[1].push({
			num: item.num,
			date: item.date,
			title: item.title
		});

		this.itemObj.value = temp;
	}

	setByNum() {
		//
	}
}

class LogItem {
	constructor() {
		this.listeners = {
			onRemove: []
		};
	}
	
	set(title, num) {
		if (!title) return;

		this.num = num;
		this.date = LogItem.getDate();
		this.title = title;

		this.init();
	}

	get(title) {
		if (!title) return;

		//
	}

	init() {
		this.item = document.createElement('div');
		this.item.classList.add('log-item');
		this.item.innerHTML = `
			<div class="log-num">${this.num}</div>
			<div class="log-date">[${this.date}]</div>
			<div class="log-title">${Utils.escapeHTML(this.title)}</div>
			<div class="log-options option-buttons">
				<button title="Копировать">📄</button>
				<button title="Изменить название">✏️</button>
				<button title="Удалить">🗑️</button>
			</div>
		`;

		this.numDiv = this.item.querySelector('.log-num');
		this.dateDiv = this.item.querySelector('.log-date');
		this.titleDiv = this.item.querySelector('.log-title');

		const buttons = this.item.querySelectorAll('button');

		this.copyBtn = buttons[0];
		this.renameBtn = buttons[1];
		this.removeBtn = buttons[2];

		this.copyBtn.onclick = () => Utils.copy(this.num, `[${this.date}]`, this.title);
		this.renameBtn.onclick = () => this.rename();
		this.removeBtn.onclick = () => this.remove();
	}

	updateNum(num) {
		this.num = num;
		this.numDiv.textContent = num;
	}

	updateDate() {
		const temp = LogItem.getDate();
		this.date = temp;
		this.dateDiv.textContent = `[${temp}]`;
	}

	rename(title = 'Введите название', defaultValue = this.title) {
		new ModalPrompt(title, e => {
			if (e) {
				if (e === this.title) {
					this.rename('Название не должно совпадать', defaultValue);
				} else {
					this.updateTitle(e);
					this.updateDate();
				}
			} else if (e?.length < 1) {
				this.rename('Название не может быть пустым', '');
			}
		}, defaultValue);
	}

	updateTitle(title) {
		this.title = title;
		this.titleDiv.textContent = title;
	}

	remove() {
		new ModalConfirm(`Вы точно хотите удалить пункт "${Utils.escapeHTML(this.title)}"?\n\nНомер: ${this.num}\nДата: ${this.date}`, e => {
			if (e) {
				this.item.remove();
				this.listeners.onRemove.forEach(c => c(this.num));
			}
		}, true);
	}

	addListener(event, callback) {
		this.listeners[event].push(callback);
	}

	static getDate() {
		const temp = new Date();

		const hours = this.getDateComp(temp.getHours());
		const minutes = this.getDateComp(temp.getMinutes());
		const seconds = this.getDateComp(temp.getSeconds());

		const day = this.getDateComp(temp.getDate());
		const month = this.getDateComp(temp.getMonth() + 1);
		const year = temp.getFullYear();

		return `${hours}:${minutes}:${seconds} ${day}.${month}.${year}`;
	}

	static getDateComp(num) {
		return String(num).padStart(2, '0');
	}
}

Board.content = `
	<div class="log-panel">
		<div class="glass">
			<button class="findBtn" title="Найти">🔍</button>
			<input class="log-input" placeholder="Содержимое пункта">
			<button class="sendBtn" title="Отправить">⬆️</button>
		</div>
	</div>
`;
Board.onInit = e => {
	const findBtn = e.main.querySelector('.findBtn');
	const logInput = e.main.querySelector('.log-input');
	const sendBtn = e.main.querySelector('.sendBtn');
	const LogMan = new LogManager(e.itemObj);

	findBtn.onclick = () => new ModalAlert('WIP');

	sendBtn.onclick = () => {
		if (!logInput.value.trim()) {
			new ModalAlert('Пункт не должен быть пустым!');
			return;
		}

		const temp = new LogItem();
		temp.set(logInput.value, LogMan.newNum());
		logInput.value = '';

		temp.addListener('onRemove', e => console.log(e));

		e.main.appendChild(temp.item);
	};
};
