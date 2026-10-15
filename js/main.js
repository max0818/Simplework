class Main {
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
}

class Utils {
	static removeItemInArray(array = [], index = 0) {
		const temp = [];

		for (let i = 0; i < array.length; i++) {
			if (i < index || i > index) temp.push(array[i]);
		}

		return temp;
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

		return String(string).replace(/[&<>"'`=\/]/g, ch => temp[ch]);
	}

	static copy(...args) {
		if (args.length > 0) {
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
	static debugMode = false;
	static debugCounter = 0;

	static send(msg) {
		if (!this.debugMode || !msg) return;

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
		const count = this.debugCounter;
		++this.debugCounter;

		return this.autoFormatCounter(count);
	}

	static autoFormatCounter(count) {
		return (count + '').padStart(4, '0');
	}
}

function log(msg) {Log.send(msg)}
function error(msg) {Log.error(msg)}

Log.debugMode = true;
