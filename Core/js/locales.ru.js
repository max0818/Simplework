(function () {
  const SW = window.SW;
  SW.i18n.registerLocale('ru', {
    'hub.title': 'Simplework',
    'hub.subtitle': 'Набор простых инструментов',
    'hub.export_all': 'Экспорт всего',
    'hub.import': 'Импорт',

    'theme.auto': 'Авто',
    'theme.light': 'Светлая',
    'theme.dark': 'Тёмная',

    'tool.note.title': 'Заметки',
    'tool.task.title': 'Задачи',
    'tool.count.title': 'Счётчики',
    'tool.log.title': 'Логи',
    'tool.random.title': 'Случайности',
    'tool.calc.title': 'Расчёты',
    'tool.rainbow.title': 'Цвет',
    'tool.password.title': 'Пароли',

    'tool.back': '← Хаб',
    'tool.soon': 'Скоро здесь будет интерфейс инструмента.',

    'common.add': 'Добавить',
    'common.save': 'Сохранить',
    'common.cancel': 'Отмена',
    'common.delete': 'Удалить',
    'common.export': 'Экспорт',
    'common.import': 'Импорт',
    'common.yes': 'Да',
    'common.no': 'Нет',
    'common.close': 'Закрыть',
    'common.confirm': 'Подтвердить',
    'common.add_mode': 'Добавить',
    'common.replace_mode': 'Заменить',

    'folders.all': 'Все',
    'folders.nofolder': 'Без папки',
    'folders.new': '+ Папка',
    'folders.rename': 'Переименовать',
    'folders.delete': 'Удалить папку',
    'folders.name_placeholder': 'Название папки',
    'folders.delete_confirm': 'Удалить папку "{name}"? Элементы останутся без папки.',

    'search.placeholder': 'Поиск...',

    'sort.updated_desc': 'Сначала новые',
    'sort.updated_asc': 'Сначала старые',
    'sort.title_asc': 'По названию А-Я',
    'sort.title_desc': 'По названию Я-А',

    'note.new': '+ Новая заметка',
    'note.title_placeholder': 'Заголовок',
    'note.text_placeholder': 'Текст заметки...',
    'note.tags_placeholder': 'Теги через запятую',
    'note.pin': 'Закрепить',
    'note.unpin': 'Открепить',
    'note.empty_editor': 'Выберите заметку слева или создайте новую',
    'note.empty_list': 'Заметок пока нет',
    'note.delete_confirm': 'Удалить эту заметку?',

    'import.title': 'Импорт',
    'import.scope_all': 'Файл содержит экспорт всего хаба. Выберите режим:',
    'import.scope_tool': 'Файл содержит экспорт инструмента. Выберите режим:',
    'import.wrong_file': 'Файл не подходит для этого инструмента',
    'import.error': 'Ошибка импорта: {msg}',
    'import.done': 'Импортировано элементов: {n}',
    'import.done_single': 'Импортирован один элемент',
    'import.hub_only_all': 'В хабе можно импортировать только полный бэкап (.swb)',
    'import.in_tool_hint': 'Откройте файл в соответствующем инструменте'
  });
})();