class LogManager {
	constructor(e) {
		this.itemObj = e.itemObj;
		this.parent = e.parent;
		this.main = e.main;

		this.listeners = [];

		this.init();
	}

	init() {
		let temp = this.itemObj.value;

		if (temp.length < 1) {
			temp = [1, []];
			this.itemObj.value = temp;
		} else {
			temp[1].forEach(i => this.createItem(i.title, i.num, i.date));
		}
	}

	createItem(title, num, date) {
		const temp = new LogItem(title, num, date);

		const idx = this.onRemoveItem(e => {
			temp.updateNum(e);
			this.setByNum(temp);
		});
		temp.addListener('onChangeTitle', () => this.setByNum(temp));
		temp.addListener('onRemove', e => {
			this.listeners = Utils.removeItemInArray(this.listeners, idx);
			this.remove(e);
		});

		this.main.appendChild(temp.item);

		this.parent.scrollTop = this.parent.scrollHeight;

		return temp;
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

	setByNum(item) {
		const temp = this.itemObj.value;

		const idx = item.num - 1;
		temp[1][idx].num = item.num;
		temp[1][idx].date = item.date;
		temp[1][idx].title = item.title;

		this.itemObj.value = temp;
	}

	onRemoveItem(callback) {
		this.listeners.push(callback);
		return this.listeners.length - 1;
	}

	remove(num) {
		const temp = this.itemObj.value;

		--temp[0];

		const idx = num - 1;
		temp[1] = Utils.removeItemInArray(temp[1], idx);

		this.itemObj.value = temp;

		for (let i = idx; i < this.listeners.length; i++) {
			this.listeners[i](i + 1);
		}
	}
}

class LogItem {
	constructor(title, num, date) {
		if (!title) return;

		this.num = num;
		this.date = date || LogItem.getDate();
		this.title = title;

		this.listeners = {
			onChangeTitle: [],
			onRemove: []
		};

		this.init();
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

		this.copyBtn.onclick = () => Utils.copy(
			this.num,
			`[${this.date}]`,
			`"${this.title}"`
		);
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
					this.updateDate();
					this.updateTitle(e);
				}
			} else if (e?.length < 1) {
				this.rename('Название не может быть пустым', '');
			}
		}, defaultValue);
	}

	updateTitle(title) {
		this.title = title;
		this.titleDiv.textContent = title;
		this.listeners.onChangeTitle.forEach(c => c());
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
	const LogMan = new LogManager(e);
	const findBtn = e.main.querySelector('.findBtn');
	const logInput = e.main.querySelector('.log-input');
	const sendBtn = e.main.querySelector('.sendBtn');

	findBtn.onclick = () => new ModalAlert('WIP');

	sendBtn.onclick = () => {
		if (!logInput.value.trim()) {
			new ModalAlert('Пункт не должен быть пустым!');
			return;
		}

		const temp = LogMan.createItem(logInput.value, LogMan.newNum());
		logInput.value = '';
		LogMan.add(temp);
	};
};
