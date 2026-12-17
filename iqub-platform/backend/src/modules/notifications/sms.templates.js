
const smsTemplates = {
  en: {
    dueReminder:
      'Reminder: Your contribution of {amountETB} ETB for {groupName} is due on {dueDate}.',

    drawReminder:
      'Reminder: The next draw for {groupName} is scheduled for {drawDate}.',

    general:
      'Notification from {groupName}: {message}',
  },

  am: {
    dueReminder:
      'ማስታወሻ፦ ለ{groupName} የ{amountETB} ብር መዋጮዎ በ{dueDate} የመጨረሻ ቀን አለው።',

    drawReminder:
      'ማስታወሻ፦ የ{groupName} ቀጣይ ዕጣ በ{drawDate} ይካሄዳል።',

    general:
      'ከ{groupName} ማሳወቂያ፦ {message}',
  },

  om: {
    dueReminder:
      'Yaadachiisa: Gumaachi {amountETB} ETB garee {groupName}f kaffaltan guyyaan kaffaltii isaa {dueDate} dha.',

    drawReminder:
      'Yaadachiisa: Carraan itti aanu garee {groupName} keessatti {drawDate} gaggeeffama.',

    general:
      'Beeksisa garee {groupName} irraa: {message}',
  },
};

function getSmsTemplate(type, language = 'en', values = {}) {
  const selectedLanguage = smsTemplates[language] || smsTemplates.en;
  const template = selectedLanguage[type];

  if (!template) {
    throw new Error(`Unknown SMS template type: ${type}`);
  }

  return template.replace(/\{(\w+)\}/g, (match, key) => {
    return values[key] !== undefined ? String(values[key]) : match;
  });
}

module.exports = {
  smsTemplates,
  getSmsTemplate,
};
