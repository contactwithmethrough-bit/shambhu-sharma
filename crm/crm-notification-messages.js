const notificationMessageCatalog = [
    ["Payments", [
        ["payment-recorded", "A customer payment is recorded successfully.", "Customer", "Payment recorded", "Your payment was recorded."],
        ["payment-due-tomorrow-customer", "The customer has a balance due tomorrow.", "Customer", "Payment due tomorrow", "Your payment is due tomorrow."],
        ["payment-overdue-customer", "The due date has passed and the customer still has a balance.", "Customer", "Payment overdue", "Your payment is past due. Tap to view details."],
        ["payment-corrected", "An authorized payment correction is recorded.", "Customer and authorized payment team", "Payment updated", "A payment record was corrected."],
        ["refund-recorded", "A refund is recorded.", "Customer and authorized payment team", "Refund recorded", "A refund was recorded."],
        ["payment-due-tomorrow-rm", "Customers assigned to the RM have payments due tomorrow.", "RM", "Payments due tomorrow", "{count} payments are due tomorrow."],
        ["payment-due-today-summary", "Payments in the recipient’s scope are due today.", "RM and Admin", "Payments due today", "{count} payments are due today."],
        ["payment-overdue-summary", "Payments in the recipient’s scope are overdue.", "RM and Admin", "Overdue payments", "{count} payments are overdue."],
    ]],
    ["Support tickets", [
        ["ticket-received", "A customer submits a support ticket.", "Customer", "Ticket received", "We received your support request."],
        ["ticket-assigned", "A new support ticket has an assigned RM.", "Assigned RM", "New support ticket", "A customer opened a support ticket."],
        ["ticket-unassigned", "A new support ticket has no assigned RM.", "Admin", "Ticket needs an owner", "A new ticket is waiting for an RM."],
        ["ticket-reply", "A customer-visible reply is added to a support ticket.", "Customer", "New ticket reply", "You have a new reply on your ticket."],
        ["ticket-rescheduled", "A ticket follow-up date is rescheduled.", "Customer and assigned RM", "Ticket date changed", "Your ticket has a new follow-up date."],
        ["ticket-second-reschedule", "A ticket is rescheduled for the second time.", "Admin and Super Admin", "Ticket needs review", "The follow-up date changed for the second time."],
        ["ticket-due-today", "An open ticket reaches its updated due date. Its old reminder is replaced.", "Ticket owner and assigned RM", "Ticket due today", "Please complete this ticket today."],
        ["ticket-resolved", "A support ticket is resolved.", "Customer", "Ticket resolved", "Your ticket was resolved."],
        ["ticket-reopened", "A resolved support ticket is reopened.", "Assigned RM", "Ticket reopened", "A support ticket was reopened."],
    ]],
    ["Assignments", [
        ["assignment-created", "A project is assigned to a staff member or reassigned to someone new.", "Assigned RM or developer", "New assignment", "A project was assigned to you."],
        ["task-due-soon", "An assigned task is nearing its existing deadline.", "Assigned developer and RM", "Task due soon", "A task is due soon. Tap to check the deadline."],
        ["task-overdue", "An assigned task passes its deadline.", "Assigned developer and RM", "Task overdue", "A task is past its deadline."],
        ["task-overdue-summary", "The Admin receives a summary of overdue tasks in their scope.", "Admin", "Overdue tasks", "{count} tasks are overdue."],
    ]],
    ["Work progress", [
        ["progress-published", "A project update is published for the customer.", "Customer", "Project update", "Your project has a new progress update."],
        ["milestone-complete", "A customer-visible project milestone is marked complete.", "Customer", "Milestone complete", "A step in your project is complete."],
        ["review-needed", "A published project update needs customer review.", "Customer", "Review needed", "Please review your project update."],
        ["review-approved", "The customer approves a project update.", "RM and assigned developer", "Update approved", "The customer approved the update."],
        ["review-changes", "The customer requests changes to a project update.", "RM and assigned developer", "Changes requested", "The customer asked for changes."],
        ["delivery-date-changed", "A customer-visible project delivery date changes.", "Customer and RM", "Delivery date changed", "Your project has a new delivery date."],
    ]],
];

function renderNotificationMessages(actorId, canEdit) {
    const page = el('section', '', 'v116-module notification-messages');
    const heading = el('h1', 'Notification Messages', 'v116-heading');
    const help = el('p', 'See who each alert is intended for. Message edits and On/Off settings are drafts saved on this device. Live delivery is managed separately.', 'muted');
    page.append(heading, help);

    for (const [groupName, messages] of notificationMessageCatalog) {
        const group = el('section', '', 'notification-messages-group');
        group.append(el('h2', groupName));
        for (const message of messages) {
            group.append(notificationMessageEditor(actorId, canEdit, ...message));
        }
        page.append(group);
    }
    const meetings = el('section', '', 'notification-messages-group');
    const meeting = el('article', '', 'notification-message notification-message-reference');
    meeting.append(
        el('strong', 'Zoom meeting link'),
        el('span', 'When an Admin or Super Admin sends a saved link from Meeting Link Management.', 'notification-message-meta'),
        notificationMessageRecipients('Admin and Super Admin, plus the selected RM Team, Developer Team, or both.'),
        el('span', 'The meeting title and message are set when sending. The link is delivered through CRM Notifications once meeting setup is active.', 'notification-message-meta')
    );
    meetings.append(el('h2', 'Meetings'), meeting);
    page.append(meetings);
    return page;
}

function notificationMessageRecipients(audience) {
    const recipients = el('span', '', 'notification-message-recipients');
    recipients.append(el('strong', 'Intended recipients'), el('span', audience));
    return recipients;
}

function notificationMessageEditor(actorId, canEdit, id, situation, audience, defaultTitle, defaultMessage) {
    const key = 'da-notification-message-v1:' + encodeURIComponent(actorId) + ':' + id;
    const tokenPattern = /\{[^{}]*\}/g;
    const hasMatchingTokens = (value, fallback) =>
        JSON.stringify(value.match(tokenPattern) ?? []) === JSON.stringify(fallback.match(tokenPattern) ?? []);
    const isValid = (value, maxLength, fallback) =>
        typeof value === 'string' && !!value.trim() && value.length <= maxLength && hasMatchingTokens(value, fallback);
    const details = el('details', '', 'notification-message');
    const summary = el('summary', '');
    const titlePreview = el('strong', defaultTitle);
    const messagePreview = el('span', defaultMessage, 'notification-message-preview');
    const deliveryPreview = el('span', '', 'notification-message-delivery');
    const showDelivery = enabled => {
        deliveryPreview.textContent = enabled ? 'Draft On' : 'Draft Off';
        deliveryPreview.dataset.enabled = String(enabled);
    };
    summary.append(
        titlePreview,
        deliveryPreview,
        messagePreview,
        el('span', 'When: ' + situation, 'notification-message-meta'),
        notificationMessageRecipients(audience)
    );
    const form = el('form', '', 'notification-message-form');
    const title = el('input', '');
    title.type = 'text';
    title.required = true;
    title.maxLength = 60;
    title.value = defaultTitle;
    const body = el('textarea', '');
    body.required = true;
    body.maxLength = 160;
    body.rows = 2;
    body.value = defaultMessage;

    const delivery = el('input', '', 'notification-message-checkbox');
    delivery.type = 'checkbox';
    delivery.checked = true;
    try {
        const saved = JSON.parse(localStorage.getItem(key));
        if (saved && isValid(saved.title, title.maxLength, defaultTitle) && isValid(saved.body, body.maxLength, defaultMessage)) {
            title.value = titlePreview.textContent = saved.title;
            body.value = messagePreview.textContent = saved.body;
            delivery.checked = saved.enabled !== false;
        }
    } catch {
        // The approved defaults remain available when browser storage cannot be read.
    }

    showDelivery(delivery.checked);
    const deliveryLabel = el('label', '', 'notification-message-toggle');
    const deliveryChoice = el('span', delivery.checked ? 'On' : 'Off', 'notification-message-choice');
    delivery.setAttribute('aria-label', 'Enable ' + defaultTitle + ' in this draft');
    delivery.addEventListener('change', () => {
        deliveryChoice.textContent = delivery.checked ? 'On' : 'Off';
        status.textContent = 'Save draft to keep this setting.';
    });
    deliveryLabel.append(el('span', 'Enable in this draft'), delivery, deliveryChoice);

    const titleLabel = el('label', 'Title');
    const bodyLabel = el('label', 'Message');
    titleLabel.append(title);
    bodyLabel.append(body);
    const save = el('button', 'Save draft', 'primary');
    save.type = 'submit';
    const status = el('p', '', 'notification-message-status');
    status.setAttribute('role', 'status');
    const actions = el('div', '', 'notification-message-actions');
    actions.append(save, status);
    form.append(titleLabel, bodyLabel);
    if (defaultMessage.includes('{count}')) {
        form.append(el('p', 'Keep {count} in the message. It stands for the actual total.', 'muted'));
    }
    form.append(deliveryLabel, actions);
    form.addEventListener('submit', event => {
        event.preventDefault();
        if (!canEdit()) return;
        const newTitle = title.value.trim();
        const newBody = body.value.trim();
        if (!isValid(newTitle, title.maxLength, defaultTitle) || !isValid(newBody, body.maxLength, defaultMessage)) {
            status.textContent = 'Enter a title and message. Keep any required placeholders.';
            return;
        }
        try {
            localStorage.setItem(key, JSON.stringify({title: newTitle, body: newBody, enabled: delivery.checked}));
            title.value = titlePreview.textContent = newTitle;
            body.value = messagePreview.textContent = newBody;
            showDelivery(delivery.checked);
            status.textContent = 'Draft saved on this device.';
        } catch {
            status.textContent = 'Draft could not be saved. Browser storage is unavailable.';
        }
    });
    details.append(summary, form);
    return details;
}
