class Counter {
	static buttonContent = {
		standard: ['-', '+'],
		mult: ['÷', '×'],
		exp: ['√', '^']
	};

	constructor(itemObj) {
		this.itemObj = itemObj;
		this.listeners = {
			onChangeValue: [],
			onChangeMode: []
		};
	}

	addListener(listener, callback) {
		this.listeners[listener].push(callback);
	}

	get() {
		if (this.itemObj.value.length > 0) {
			const temp = this.itemObj.value;

			this.value = temp[0];
			this.step = temp[1];
			this.mode = temp[2];
		} else this.set();
	}

	set() {
		this.value = 0;
		this.step = 1;
		this.mode = 'standard';

		this.itemObj.value = [this.value, this.step, this.mode];
	}

	copy() {
		Main.copy(this.value);
	}

	greater() {
		if (this.isZero()) return;
		const temp = eval(this.value + this.getComp(true) + this.step);
		this.setValue(temp);
	}

	less() {
		if (this.isZero()) return;
		const temp = eval(this.value + this.getComp() + this.step);
		this.setValue(temp);
	}

	isZero() {
		if (!this.isZeroComp()) return;
		new ModalAlert('Шаг счётчика не должен быть равен нулю!');
		return true;
	}

	isZeroComp() {
		return this.step === 0 || !this.step;
	}

	getComp(isGreater = false) {
		switch (this.mode) {
			case ('standard'): return isGreater ? '+' : '-';
			case ('mult'): return isGreater ? '*' : '/';
			case ('exp'): return isGreater ? '**' : '**1/';
		}
	}

	setValue(value) {
		this.value = value;

		this.listeners.onChangeValue.forEach(c => c(this.value));

		const temp = this.itemObj.value;
		temp[0] = this.value;
		this.itemObj.temp;
	}

	setStep(value) {
		this.step = value;

		const temp = this.itemObj.value;
		temp[1] = Number(this.step);
		this.itemObj.value = temp;
	}

	setMode(value) {
		this.mode = value;

		this.listeners.onChangeMode.forEach(c => c(this.mode));

		const temp = this.itemObj.value;
		temp[2] = this.mode;
		this.itemObj.value = temp;
	}

	reset() {
		new ModalConfirm('Вы точно хотите сбросить счётчик?', e => {
			if (e) this.setValue(0);
		}, true);
	}
}

Board.content = `
	<div class="glass counter-main">
		<header class="counter-value">0</header>
		<footer>
			<button class="lessBtn">-</button>
			<button class="copyBtn">📄</button>
			<button class="greaterBtn">+</button>
		</footer>
	</div>
	<div class="glass counter-options">
		<div>
			<div>
				<div>Шаг</div>
				<div>
					<input placeholder="0" value="1" type="number" class="counter-step">
				</div>
			</div>
			<div>
				<div>Режим</div>
				<div>
					<select class="counter-mode">
						<option value="standard" selected>Обычный</option>
						<option value="mult">Умножение</option>
						<option value="exp">Возведение</option>
					</select>
				</div>
			</div>
			<div>
				<button class="resetBtn">Сбросить</button>
			</div>
		</div>
	</div>
`;
Board.onInit = e => {
	const value = e.main.querySelector('.counter-value');
	const lessBtn = e.main.querySelector('.lessBtn');
	const copyBtn = e.main.querySelector('.copyBtn');
	const greaterBtn = e.main.querySelector('.greaterBtn');
	const step = e.main.querySelector('.counter-step');
	const mode = e.main.querySelector('.counter-mode');
	const resetBtn = e.main.querySelector('.resetBtn');

	const temp = new Counter(e.itemObj);
	temp.get();

	value.textContent = temp.value;
	step.value = temp.step;
	mode.value = temp.mode;

	lessBtn.onclick = () => temp.less();
	greaterBtn.onclick = () => temp.greater();
	temp.addListener('onChangeValue', e => value.textContent = e);
	temp.addListener('onChangeMode', e => {
		lessBtn.textContent = Counter.buttonContent[e][0];
		greaterBtn.textContent = Counter.buttonContent[e][1];
	});
	temp.listeners.onChangeMode.forEach(c => c(temp.mode));
	copyBtn.onclick = () => temp.copy();
	step.oninput = () => temp.setStep(step.value);
	mode.onchange = () => temp.setMode(mode.value);
	resetBtn.onclick = () => temp.reset();
};
