class Crypt {
	// Зашифровать строку
	static async encrypt(value, password) {
		// Проверка строки и пароля
		if (
			value === '' ||
			value === null ||
			value === undefined ||
			value.length < 1 ||
			password === '' ||
			password === null ||
			password === undefined ||
			password.length < 1
		) return null;
		
		// --- Подготовка шифруемой строки ---

		// Кодирование строки в байты
		const textEncoder = new TextEncoder();
		const plainBytes = textEncoder.encode(value);
		
		// Генерация соли (обеспечивает непохожесть результата шифрования одинаковых строк)
		const salt = crypto.getRandomValues(new Uint8Array(16));

		// Генерация IV (Вектор инициализации - Initialization Vector)
		const iv = crypto.getRandomValues(new Uint8Array(12));

		// --- Подготовка ключа ---

		const key = await this.getKey(password, salt);

		// --- Шифрование ---

		const encrypted = await crypto.subtle.encrypt(
			{
				name: 'AES-GCM', // Название алгоритма
				iv: iv, // Вектор инициализации
				tagLength: 128 // Длинна тега аутентификации в битах
			},
			key, // Ключ для шифрования
			plainBytes // Шифруемая строка
		);

		// --- Финальная сборка ---

		// Создание массива для результата шифрования
		const result = new Uint8Array(
			salt.length + // 16 байт
			iv.length + // 12 байт
			encrypted.byteLength // зашифрованные данные и тег (Длинна зависит от шифруемой строки)
		);

		// Копирование в определённом порядке
		result.set(salt, 0); // Копирование соли
		result.set(iv, salt.length); // Копирование вектора инициализации
		result.set(new Uint8Array(encrypted), salt.length + iv.length); // Зашифрованная строка

		// Преобразование в hex-строку
		const hexString = Array.from(result).map(a => a.toString(16).padStart(2, '0')).join('');

		// Результат
		return hexString;
	}
	
	// Расшифровать строку
	static async decrypt(hexString, password) {
		// Проверка строки и пароля
		if (
			hexString === '' ||
			hexString === null ||
			hexString === undefined ||
			hexString.length < 1 ||
			password === '' ||
			password === null ||
			password === undefined ||
			password.length < 1
		) return null;

		// --- Извлечение данных ---

		const fullData = new Uint8Array( // Массив байтов из hex-строки
			Array.from(
				hexString.match(/.{2}/g) || [], 
				b => parseInt(b, 16)
			)
		);
		const salt = fullData.slice(0, 16); // Соль
		const iv = fullData.slice(16, 28); // Вектор инициализации
		const encryptedData = fullData.slice(28); // Зашифрованные данные

		// --- Подготовка ключа ---

		const key = await this.getKey(password, salt);

		// --- Расшифровка ---

		try {
			const decrypted = await crypto.subtle.decrypt(
				{
					name: 'AES-GCM',
					iv: iv,
					tagLength: 128
				},
				key,
				encryptedData
			);

			return new TextDecoder().decode(decrypted);
		} catch {
			return null;
		}
	}

	// Получение ключа
	static async getKey(password, salt) {
		const textEncoder = new TextEncoder();

		// Импорт пароля как "сырой" материал
		const keyMaterial = await crypto.subtle.importKey(
			'raw', // Просто байты
			textEncoder.encode(password), // Кодированный пароль
			'PBKDF2', // Используемый алгоритм
			false, // Ключ нельзя экспортировать
			['deriveKey'] // Можно использовать только для генерации других ключей
		);

		// Получение ключа
		const key = await crypto.subtle.deriveKey(
			{
				name: 'PBKDF2', // Название алгоритма
				salt: salt, // Сгенерированная до этого соль
				iterations: 100000, // Количество повторений
				hash: 'SHA-256' // Алгоритм хеширования
			},
			keyMaterial, // Материал
			{
				name: 'AES-GCM', // Для чего будем использовать ключ
				length: 256 // Длина ключа в битах
			},
			false, // Не экспортируемый
			['encrypt', 'decrypt'] // Можно шифровать и расшифровать
		);

		return key;
	}
}
