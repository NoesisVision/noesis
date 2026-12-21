package com.example.qdocmanagement.notifications;

import vision.noesis.annotations.Gateway;

/**
 * Port that delivers a notification to a user.
 */
@Gateway
public interface NotificationSender {

	/**
	 * Delivers one notification to its recipient.
	 * @param notification the notification to deliver
	 */
	void send(Notification notification);

}
