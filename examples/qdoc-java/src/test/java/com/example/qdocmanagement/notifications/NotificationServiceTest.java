package com.example.qdocmanagement.notifications;

import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class NotificationServiceTest {

	private final RecordingNotificationSender sender = new RecordingNotificationSender();

	private final NotificationService service = new NotificationService(sender);

	private static final Recipient ANNA = new Recipient("anna");

	private static final Recipient BEN = new Recipient("ben");

	private static final Recipient CLARA = new Recipient("clara");

	@Nested
	@DisplayName("notifyUsers")
	class NotifyUsersTests {

		@Nested
		@DisplayName("Each named recipient receives the notification")
		class EachNamedRecipientReceivesTheNotification {

			@Test
			@DisplayName("Three recipients notified")
			void three_recipients_notified() {
				NotifyUsers request = new NotifyUsers(List.of(ANNA, BEN, CLARA), "Subject", "Body");

				service.notifyUsers(request);

				assertThat(sender.delivered).containsExactlyInAnyOrder(new Notification(ANNA, "Subject", "Body"),
						new Notification(BEN, "Subject", "Body"), new Notification(CLARA, "Subject", "Body"));
			}

		}

		@Nested
		@DisplayName("A failed delivery stops no other")
		class AFailedDeliveryStopsNoOther {

			@Test
			@DisplayName("One delivery fails")
			void one_delivery_fails() {
				NotifyUsers request = new NotifyUsers(List.of(ANNA, BEN, CLARA), "Subject", "Body");
				sender.failFor(ANNA);

				service.notifyUsers(request);

				assertThat(sender.delivered).containsExactlyInAnyOrder(new Notification(BEN, "Subject", "Body"),
						new Notification(CLARA, "Subject", "Body"));
			}

		}

	}

}
