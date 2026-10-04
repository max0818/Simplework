Board.content = `<textarea></textarea>`;
Board.onopen = e => {
	const input = e.main.querySelector('textarea');
	input.value = e.itemObj.value[0] || '';

	input.oninput = () => {
		e.itemObj.value = [input.value];
	};
};
