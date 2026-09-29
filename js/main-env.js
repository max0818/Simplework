const about = document.querySelector('h2');
const toolList = document.getElementById('tool-list');

about.onclick = () => alert(`
${document.title}

© ${new Date().getFullYear()} max0818
`);

class ListManager {
	static add(title) {
		const item = document.createElement('a');
		item.innerHTML = `
			<article>
				<div><img src="${this.getHref(title) + '/icon.png'}" alt="${title}"></div>
				<h3>${title}</h3>
			</article>
		`;

		item.href = this.getHref(title) + '/main.html';

		toolList.appendChild(item);
	}

	static getHref(title) {
		return 'tools/' + title;
	}
}

const temp = ['Note'];//, 'Task', 'Count', 'Random', 'Calc', 'Rainbow', 'Password', 'Log'];
for (let i = 0; i < temp.length; i++) {
	ListManager.add(temp[i] + 'Const');
}

//ListManager.add('EncryptIt');
