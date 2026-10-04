document.oncontextmenu = e => e.preventDefault();

class Main {
	static debugMode = false;
	static debugCounter = 0;

	static save(key, string) {
		localStorage.setItem(key, string);
	}

	static load(key) {
		return localStorage.getItem(key);
	}

	static saveObj(key, obj) {
		this.save(key, JSON.stringify(obj));
	}

	static loadObj(key) {
		return JSON.parse(this.load(key) || '[]');
	}

	static removeItemInArray(array = [], index = 0) {
		const temp = [];

		for (let i = 0; i < array.length; i++) {
			if (i < index || i > index) temp.push(array[i]);
		}

		return temp;
	}

	static setDebugMode(on = false) {
		this.debugMode = on;
	}

	static escapeHTML(string) {
		const temp = {
			'&': '&amp;',
			'<': '&lt;',
			'>': '&gt;',
			'"': '&quot;',
			"'": '&#x27;',
			'/': '&#x2F;',
			'`': '&#x60;',
			'=': '&#x3D;'
		};

		//return String(string).replace(/[&<>"'`=\/]/g, ch => temp[ch]);
		return string;
	}

	static copy(...args) {
		if (args.length > 0) {
			if (!this.copyMessage) {
				this.copyMessage = true;

				const temp = document.createElement('div');
				temp.classList.add('copy-message');
				temp.textContent = 'Скопировано!';
				document.body.appendChild(temp);

				setTimeout(() => this.copyMessage = false, 2000);
			}

			let text = '';

			for (let i = 0; i < args.length; i++) {
				text += args[i] + ' ';
			}

			try {
				navigator.clipboard.writeText(text.trim());
			} catch (e) {
				console.error(e);
			}
		}
	}
}

class Log {
	static send(msg) {
		if (!Main.debugMode || !msg) return;

		const logMsg = `(DEBUG) [${this.getCount()}] [${this.getTime()}] ${msg}`;

		console.log(logMsg);
		return logMsg;
	}

	static error(msg) {
		if (!msg) return;

		console.error(msg);
	}

	static getTime() {
		const d = new Date();

		const h = this.autoFormat(d.getHours());
		const m = this.autoFormat(d.getMinutes());
		const s = this.autoFormat(d.getSeconds());
		const ms = this.autoFormatMs(d.getMilliseconds());

		return `${h}:${m}:${s}.${ms}`;
	}

	static autoFormat(num) {
		return (num + '').padStart(2, '0');
	}
	
	static autoFormatMs(ms) {
		return (ms + '').padStart(3, '0');
	}

	static getCount() {
		const count = Main.debugCounter;
		++Main.debugCounter;

		return this.autoFormatCounter(count);
	}

	static autoFormatCounter(count) {
		return (count + '').padStart(4, '0');
	}
}

function log(msg) {Log.send(msg)}
function error(msg) {Log.error(msg)}

Main.setDebugMode();
