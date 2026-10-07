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
				<div><input placeholder="0" value="1" type="number" class="counter-step"></div>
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
				<button>Сбросить</button>
			</div>
		</div>
	</div>
`;
Board.onInit = e => {
	//
};
