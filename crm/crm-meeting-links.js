const meetingAudiences = [
    ['rm', 'RM Team'],
    ['developer', 'Developer Team'],
    ['both', 'RM + Developer Teams'],
];

function meetingZoomURL(value) {
    if (typeof value !== 'string' || value.length > 1000) return null;
    if (!/^https:\/\/([a-z0-9-]+\.)*zoom\.us\/(j\/\d+|my\/[A-Za-z0-9._-]+)(\?[^\s#]+)?$/.test(value) || /[\s\\]/.test(value)) return null;
    return value;
}

async function meetingLinksAPI(op, data = {}) {
    return (await api('meeting_links', {op, data})).result;
}

async function openMeetingLinks() {
    if (!canOpenMeetingLinks()) return;
    const scope = v116Workspace;
    navEnter('meeting-links', openMeetingLinks);
    const frame = navCurrent;
    const current = () => v116Workspace === scope && navCurrent === frame && canOpenMeetingLinks();
    show('core');
    const page = el('section', '', 'v116-module meeting-links');
    const heading = el('h1', 'Meeting Link Management', 'v116-heading');
    const loading = el('p', 'Loading meeting links…', 'muted');
    loading.setAttribute('role', 'status');
    page.append(heading, loading);
    replaceTableContent($('coreBody'), page);
    try {
        const links = await meetingLinksAPI('list');
        if (!current() || !page.isConnected) return;
        loading.remove();
        if (canManageTeamSettings()) {
            const sent = meetingLinksSent(links.sent ?? []);
            page.append(meetingLinksManager(links.saved, current, sent.add), sent.section);
        }
        page.append(meetingLinksInbox(links.received));
        r3fReadyRead();
    } catch (error) {
        if (!current() || !page.isConnected || readNavigation?.signal.aborted) return;
        loading.textContent = error.message || 'Meeting links could not be loaded.';
        page.append(readButton('Retry meeting links', openMeetingLinks));
    }
}

function meetingJoinLink(url, label = 'Join Zoom meeting') {
    const link = el('a', label, 'meeting-link-join');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    return link;
}

const meetingTimeFormat = new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata',
});

function meetingSchedule(startsAt) {
    if (!startsAt) return null;
    const start = new Date(startsAt);
    if (!Number.isFinite(start.getTime())) return null;
    const time = el('time', meetingTimeFormat.format(start) + ' IST');
    time.dateTime = start.toISOString();
    const timing = el('p', 'Meeting: ');
    timing.append(time);
    return timing;
}

function meetingLinksSent(initial) {
    const section = el('section', '', 'meeting-link-card');
    section.append(el('h2', 'Sent meetings'),
        el('p', 'To start a meeting, sign in to Zoom as its host or alternative host.', 'muted'));
    const empty = el('p', 'No meetings have been sent yet.', 'muted');
    const cards = el('div', '', 'meeting-link-sent-grid');
    section.append(empty, cards);
    function add(meeting) {
        const url = meetingZoomURL(meeting.url);
        if (!url || !meeting.request_id) return;
        const card = el('article', '', 'meeting-link-card meeting-link-sent-card');
        card.dataset.meetingRequest = meeting.request_id;
        const team = meetingAudiences.find(([value]) => value === meeting.audience);
        card.append(el('h3', meeting.label),
            meetingSchedule(meeting.starts_at) ?? el('p', 'Meeting time not specified.', 'muted'));
        if (team) card.append(el('p', team[1] + ' · Admin and Super Admin', 'muted'));
        if (meeting.message) card.append(el('p', meeting.message, 'meeting-link-message'));
        card.append(meetingJoinLink(url, 'Tap to start meeting'));
        [...cards.children].find(child => child.dataset.meetingRequest === meeting.request_id)?.remove();
        cards.prepend(card);
        if (cards.childElementCount > 50) cards.lastElementChild.remove();
        empty.hidden = true;
    }
    [...initial].reverse().forEach(add);
    return {section, add};
}

function meetingLinksInbox(received) {
    const section = el('section', '', 'meeting-link-card');
    const header = el('div', '', 'meeting-link-heading');
    header.append(el('h2', 'Received Zoom links'), readButton('Refresh links', openMeetingLinks));
    section.append(header);
    if (!received.length) section.append(el('p', 'No meeting links have been sent to you yet.', 'muted'));
    for (const meeting of received) {
        const url = meetingZoomURL(meeting.url);
        if (!url) continue;
        const row = el('div', '', 'meeting-link-inbox-row');
        const description = el('div', '');
        description.append(el('strong', meeting.label));
        const timing = meetingSchedule(meeting.starts_at);
        if (timing) {
            description.append(timing);
            row.classList.add('meeting-link-inbox-with-message');
        }
        description.append(el('p', 'Received: ' + stamp(meeting.received_at), 'muted'));
        const message = typeof meeting.message === 'string' ? meeting.message.trim() : '';
        if (message) {
            description.append(el('p', message, 'meeting-link-message'));
            row.classList.add('meeting-link-inbox-with-message');
        }
        row.append(description, meetingJoinLink(url));
        section.append(row);
    }
    return section;
}

function meetingLinksManager(initial, current, addSent) {
    const saved = new Map(initial.map(link => [link.id, link]));
    const panel = el('div', '', 'meeting-link-manager');
    const library = el('section', '', 'meeting-link-card');
    const picker = el('select', '');
    const pickerLabel = el('label', 'Choose a saved link');
    pickerLabel.append(picker);
    const name = el('input', '');
    name.type = 'text';
    name.maxLength = 100;
    name.required = true;
    const url = el('input', '');
    url.type = 'url';
    url.maxLength = 1000;
    url.required = true;
    url.placeholder = 'https://zoom.us/j/…';
    const nameLabel = el('label', 'Saved link name');
    const urlLabel = el('label', 'Zoom join link');
    nameLabel.append(name);
    urlLabel.append(url);
    const form = el('form', '');
    const save = el('button', 'Save link', 'primary');
    save.type = 'submit';
    const add = el('button', 'New link');
    add.type = 'button';
    const archive = button('Archive link', async () => {
        const link = saved.get(editingId);
        if (!link || !canChange() || !await r53Confirm('Archive “' + link.label + '”? Previously sent links will stay in recipients’ inboxes.','Archive link','Archive') || !current() || !canChange()) return;
        await meetingLinksAPI('archive', {id: link.id, version: link.version});
        if (!current()) return;
        saved.delete(link.id);
        refreshPicker('');
        edit(null);
        libraryStatus.textContent = 'Link archived.';
    });
    const actions = el('div', '', 'meeting-link-actions');
    actions.append(save, add, archive);
    const libraryStatus = el('p', '', 'meeting-link-feedback');
    libraryStatus.setAttribute('role', 'status');
    form.append(nameLabel, urlLabel, actions, libraryStatus);
    library.append(el('h2', 'Saved Zoom links'), pickerLabel, form);

    const delivery = el('section', '', 'meeting-link-card');
    const recipients = el('fieldset', '');
    recipients.append(el('legend', 'Send to'));
    const radios = meetingAudiences.map(([value, text], index) => {
        const label = el('label', '', 'meeting-link-recipient');
        const radio = el('input', '');
        radio.type = 'radio';
        radio.name = 'meeting-link-recipient';
        radio.value = value;
        radio.checked = index === 0;
        label.append(radio, el('span', text));
        recipients.append(label);
        return radio;
    });
    const title = el('input', '');
    title.type = 'text';
    title.maxLength = 100;
    const titleLabel = el('label', 'Meeting title');
    titleLabel.append(title, el('small', 'Leave blank to use the saved link name.', 'muted'));
    const start = el('input', '');
    start.type = 'datetime-local';
    const startLabel = el('label', 'Meeting date and time (IST, optional)');
    startLabel.append(start);
    const message = el('textarea', '');
    message.rows = 3;
    message.maxLength = 500;
    message.placeholder = 'Example: Review this week’s work and confirm next steps.';
    const messageLabel = el('label', 'Meeting message (optional)');
    messageLabel.append(message);
    const selectedInfo = el('p', '', 'meeting-link-selected');
    const deliveryStatus = el('p', '', 'meeting-link-feedback');
    deliveryStatus.setAttribute('role', 'status');
    const send = button('Send Zoom link', async () => {
        const link = saved.get(picker.value);
        if (!link || !canChange() || busy) return;
        const audience = radios.find(radio => radio.checked).value;
        const subject = title.value.trim();
        const text = message.value.trim();
        if (!start.reportValidity()) return;
        const startsAt = start.value || null;
        const key = JSON.stringify([link.id, link.version, audience, subject, text, startsAt]);
        const requestId = pendingSends.get(key) ?? crypto.randomUUID();
        pendingSends.set(key, requestId);
        send.textContent = 'Sending…';
        busy = true;
        syncSelection();
        try {
            const result = await meetingLinksAPI('send', {id: link.id, version: link.version, audience, request_id: requestId, title: subject, message: text, starts_at_ist: startsAt});
            pendingSends.delete(key);
            if (current()) {
                title.value = '';
                start.value = '';
                message.value = '';
                addSent({
                    request_id: requestId, label: subject || link.label, url: link.url, audience,
                    starts_at: startsAt ? startsAt + ':00+05:30' : null, message: text,
                });
                deliveryStatus.textContent = '“' + (subject || link.label) + '” sent to ' + result.recipient_count + (result.recipient_count === 1 ? ' person' : ' people') + ' in CRM Notifications.';
            }
        } catch (error) {
            if (current()) deliveryStatus.textContent = error.message || 'Could not confirm delivery. Retry with the same selection.';
        } finally {
            busy = false;
            send.textContent = 'Send Zoom link';
            syncSelection();
        }
    });
    send.classList.add('primary');
    delivery.append(el('h2', 'Send a Zoom link'), selectedInfo, titleLabel, startLabel, messageLabel, recipients,
        el('p', 'Admin and Super Admin are included every time.', 'muted'), send, deliveryStatus);
    panel.append(library, delivery);

    let editingId = null;
    let titleLinkId = '';
    let newId = crypto.randomUUID();
    let busy = false;
    const pendingSends = new Map();
    const canChange = () => current() && canManageTeamSettings();
    function syncSelection() {
        const link = saved.get(picker.value);
        selectedInfo.textContent = link ? 'Selected link: ' + link.label : 'Choose a saved link to send.';
        if (titleLinkId !== picker.value) {
            titleLinkId = picker.value;
            title.value = '';
            start.value = '';
        }
        title.placeholder = link?.label ?? 'Choose a saved link first';
        title.disabled = !link || busy;
        start.disabled = !link || busy;
        send.disabled = !link || busy;
        message.disabled = busy;
    }
    function refreshPicker(id) {
        const empty = el('option', saved.size ? 'Select a link' : 'No saved links');
        empty.value = '';
        picker.replaceChildren(empty);
        for (const link of [...saved.values()].sort((a, b) => a.label.localeCompare(b.label))) {
            const option = el('option', link.label);
            option.value = link.id;
            picker.append(option);
        }
        picker.value = id;
        syncSelection();
    }
    function edit(link) {
        editingId = link?.id ?? null;
        if (!link) newId = crypto.randomUUID();
        name.value = link?.label ?? '';
        url.value = link?.url ?? '';
        archive.hidden = !link;
        save.textContent = link ? 'Update link' : 'Save link';
    }
    picker.addEventListener('change', () => {
        edit(saved.get(picker.value));
        syncSelection();
        libraryStatus.textContent = '';
        deliveryStatus.textContent = '';
    });
    title.addEventListener('input', () => { deliveryStatus.textContent = ''; });
    start.addEventListener('input', () => { deliveryStatus.textContent = ''; });
    message.addEventListener('input', () => { deliveryStatus.textContent = ''; });
    for (const radio of radios) radio.addEventListener('change', () => { deliveryStatus.textContent = ''; });
    add.addEventListener('click', () => {
        picker.value = '';
        edit(null);
        syncSelection();
        libraryStatus.textContent = '';
        deliveryStatus.textContent = '';
        name.focus();
    });
    form.addEventListener('submit', event => {
        event.preventDefault();
        if (!canChange()) return;
        const label = name.value.trim();
        const join = meetingZoomURL(url.value.trim());
        if (!label || !join) {
            libraryStatus.textContent = 'Enter a link name and a valid HTTPS zoom.us join link.';
            return;
        }
        void run(async () => {
            if (!canChange()) return;
            const existing = saved.get(editingId);
            const data = {id: existing?.id ?? newId, label, url: join};
            if (existing) data.version = existing.version;
            try {
                const link = await meetingLinksAPI('save', data);
                if (!current()) return;
                saved.set(link.id, link);
                edit(link);
                refreshPicker(link.id);
                libraryStatus.textContent = existing ? 'Link updated.' : 'Link saved.';
                deliveryStatus.textContent = '';
            } catch (error) {
                if (current()) libraryStatus.textContent = error.message || 'Link could not be saved.';
            }
        }, save);
    });

    refreshPicker('');
    edit(null);
    return panel;
}
