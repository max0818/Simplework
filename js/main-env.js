const toolList = document.getElementById('tool-list');

class ListManager {
	static add(title) {
		const item = document.createElement('a');
		item.innerHTML = `
			<article>
				<h3>${title}</h3>
			</article>
		`;

		item.href = this.getHref(title);

		toolList.appendChild(item);
	}

	static getHref(title) {
		return 'tools/' + title + '/main.html';
	}
}

const temp = ['Note'];//, 'Task', 'Count', 'Random', 'Calc', 'Rainbow', 'Password', 'Log'];
for (let i = 0; i < temp.length; i++) {
	ListManager.add(temp[i] + 'Const');
}

//ListManager.add('EncryptIt');
