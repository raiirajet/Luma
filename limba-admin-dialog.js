// Shared admin decision dialog: reason templates instead of window.prompt.
// Returns the trimmed reason, or null when cancelled. No backend calls here.
export function askAdminReason(title) {
  const de = document.documentElement.lang === 'de';
  const text = (german, english) => de ? german : english;
  const templates = de
    ? ['Betrugsverdacht nach Prüfung', 'Spam oder Werbung', 'Dublette eines bestehenden Inserats',
       'Falsche oder irreführende Angaben', 'Verstoss gegen die Limba-Richtlinien',
       'Dokumente unvollständig', 'Nach Prüfung freigegeben', 'Sonstiges: ']
    : ['Suspected fraud after review', 'Spam or advertising', 'Duplicate of an existing listing',
       'Incorrect or misleading information', 'Violation of the Limba guidelines',
       'Incomplete documents', 'Approved after review', 'Other: '];
  return new Promise(resolve => {
    const dialog = document.createElement('dialog');
    dialog.className = 'admin-decision-dialog';
    dialog.setAttribute('aria-labelledby', 'adminDecisionTitle');
    const heading = document.createElement('h3');
    heading.id = 'adminDecisionTitle';
    heading.textContent = title || text('Begründung der Entscheidung', 'Reason for decision');
    const hint = document.createElement('p');
    hint.className = 'admin-decision-hint';
    hint.textContent = text(
      'Wähle eine Vorlage oder schreibe eine eigene Begründung. Sie wird im Auditprotokoll gespeichert.',
      'Choose a template or write your own reason. It is stored in the audit log.');
    const chips = document.createElement('div');
    chips.className = 'admin-reason-templates';
    const area = document.createElement('textarea');
    area.className = 'admin-reason-text';
    area.maxLength = 500;
    area.rows = 4;
    area.required = true;
    area.placeholder = text('Begründung …', 'Reason …');
    area.setAttribute('aria-label', heading.textContent);
    const counter = document.createElement('p');
    counter.className = 'admin-reason-counter';
    counter.setAttribute('aria-live', 'polite');
    const actions = document.createElement('div');
    actions.className = 'admin-decision-actions';
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'outline-btn';
    cancel.textContent = text('Abbrechen', 'Cancel');
    const confirm = document.createElement('button');
    confirm.type = 'button';
    confirm.className = 'primary-btn';
    confirm.textContent = text('Entscheidung bestätigen', 'Confirm decision');
    confirm.disabled = true;
    const update = () => {
      counter.textContent = area.value.trim().length + ' / 500';
      confirm.disabled = !area.value.trim();
    };
    templates.forEach(template => {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'admin-reason-chip';
      chip.textContent = template.replace(/: $/, '');
      chip.onclick = () => { area.value = template; update(); area.focus(); };
      chips.append(chip);
    });
    area.addEventListener('input', update);
    let settled = false;
    const finish = value => {
      if (settled) return;
      settled = true;
      dialog.close();
      dialog.remove();
      resolve(value);
    };
    cancel.onclick = () => finish(null);
    confirm.onclick = () => { if (area.value.trim()) finish(area.value.trim()); };
    dialog.addEventListener('cancel', event => { event.preventDefault(); finish(null); });
    dialog.addEventListener('click', event => { if (event.target === dialog) finish(null); });
    actions.append(cancel, confirm);
    dialog.append(heading, hint, chips, area, counter, actions);
    document.body.append(dialog);
    update();
    dialog.showModal();
    area.focus();
  });
}
