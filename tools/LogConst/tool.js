class logItem {
	constructor(title) {
		if (!title) return;

		this.date = logItem.getDate();
		this.title = title;

		this.init();
	}
	
	init() {
		this.item = document.createElement('div');
		this.item.classList.add('log-item');
		this.item.innerHTML = `
			<div class="log-num">1</div>
			<div class="log-date">${this.date}</div>
			<div class="log-title">${Utils.escapeHTML(this.title)}</div>
			<div class="log-options option-buttons">
				<button title="Копировать">📄</button>
				<button title="Изменить название">✏️</button>
				<button title="Удалить">🗑️</button>
			</div>
		`;
	}

	static getDate() {
		const temp = new Date();

		const hours = temp.getHours();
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
	<div class="log-list"></div>
	<div class="log-panel">
		<div class="glass">
			<button class="findBtn">🔍</button>
			<input class="log-input" placeholder="Содержимое пункта">
			<button class="sendBtn">⬆️</button>
		</div>
	</div>
`;
Board.onInit = e => {
	const logList = e.main.querySelector('.log-list');
	const findBtn = e.main.querySelector('.findBtn');
	const logInput = e.main.querySelector('.log-input');
	const sendBtn = e.main.querySelector('.sendBtn');

	findBtn.onclick = () => new ModalAlert('WIP');

	sendBtn.onclick = () => {
		const temp = new logItem(logInput.value);
		logList.appendChild(temp.item);
	};
};
