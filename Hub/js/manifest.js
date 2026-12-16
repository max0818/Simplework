(function () {
  const SW = window.SW;
  SW.manifest = [
    { id: 'note',     icon: '📝', titleKey: 'tool.note.title',     href: 'Tools/NoteConst/index.html' },
    { id: 'task',     icon: '✅', titleKey: 'tool.task.title',     href: 'Tools/TaskConst/index.html' },
    { id: 'count',    icon: '🔢', titleKey: 'tool.count.title',    href: 'Tools/CountConst/index.html' },
    { id: 'log',      icon: '📋', titleKey: 'tool.log.title',      href: 'Tools/LogConst/index.html' },
    { id: 'random',   icon: '🎲', titleKey: 'tool.random.title',   href: 'Tools/RandomConst/index.html' },
    { id: 'calc',     icon: '🧮', titleKey: 'tool.calc.title',     href: 'Tools/CalcConst/index.html' },
    { id: 'rainbow',  icon: '🎨', titleKey: 'tool.rainbow.title',  href: 'Tools/RainbowConst/index.html' },
    { id: 'password', icon: '🔐', titleKey: 'tool.password.title', href: 'Tools/PasswordConst/index.html' }
  ];
})();