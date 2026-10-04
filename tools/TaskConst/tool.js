class Task {
	constructor(title) {
		if (!title) return;

		//
	}
}

Board.content = `
	<div class="glass list list-inPr">
		<div class="task">
			<div><button class="task-btn"></button></div>
			<div class="task-title"><span>${'Title'.repeat(67)}</span></div>
			<div class="option-buttons"><button class="task-remove">🗑️</button></div>
		</div>
		<div class="task">
			<div><button class="task-btn"></button></div>
			<div class="task-title"><span>67</span></div>
			<div class="option-buttons"><button class="task-remove">🗑️</button></div>
		</div>
	</div>
	<details class="glass list">
		<summary>
			<span>Выполненные</span>
			<span class="count">0</span>
		</summary>
		<div class="list-done">
			<div class="task">
				<div><button class="task-btn"></button></div>
				<div class="task-title"><span>67</span></div>
				<div class="option-buttons"><button class="task-remove">🗑️</button></div>
			</div>
		</div>
	</details>
	<div class="controls"><button class="addBtn">+</button></div>
`;
Board.onInit = e => {
	const addBtn = e.main.querySelector('.addBtn');

	addBtn.onclick = () => alert();
};
