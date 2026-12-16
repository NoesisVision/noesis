package com.example.qdocmanagement.preparation;

import java.time.Clock;
import java.time.ZoneOffset;
import java.util.List;

import com.example.qdocmanagement.notifications.Notification;
import com.example.qdocmanagement.notifications.NotificationService;
import com.example.qdocmanagement.notifications.Recipient;
import com.example.qdocmanagement.notifications.RecordingNotificationSender;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import static com.example.qdocmanagement.preparation.PreparationFixtures.ALICE;
import static com.example.qdocmanagement.preparation.PreparationFixtures.BOB;
import static com.example.qdocmanagement.preparation.PreparationFixtures.CAROL;
import static com.example.qdocmanagement.preparation.PreparationFixtures.NOW;
import static com.example.qdocmanagement.preparation.PreparationFixtures.aRequestNamingNoAuthor;
import static com.example.qdocmanagement.preparation.PreparationFixtures.aValidCreationRequest;
import static com.example.qdocmanagement.preparation.PreparationFixtures.assigned;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;
import static org.assertj.core.api.SoftAssertions.assertSoftly;

class QDocCreationServiceTest {

	private final InMemoryQDocRepository qdocs = new InMemoryQDocRepository();

	private final StubIdentityProvider identities = new StubIdentityProvider();

	private final RecordingPreparationEventPublisher events = new RecordingPreparationEventPublisher();

	private final RecordingNotificationSender notificationSender = new RecordingNotificationSender();

	private final QDocCreationService service = new QDocCreationService(qdocs, new SequentialDocumentNumberGenerator(),
			identities, events, new NotificationService(notificationSender), Clock.fixed(NOW, ZoneOffset.UTC));

	private List<Recipient> notifiedRecipients() {
		return notificationSender.delivered.stream().map(Notification::recipient).toList();
	}

	private static Recipient recipient(UserId user) {
		return new Recipient(user.value());
	}

	@Nested
	@DisplayName("createQDoc")
	class CreateQDocTests {

		@Nested
		@DisplayName("Only quality managers create QDocs")
		class OnlyQualityManagersCreateQDocs {

			@ParameterizedTest(name = "{0}")
			@ValueSource(strings = { "author", "reviewer", "approver", "auditor" })
			@DisplayName("Non-quality-managers are rejected")
			void non_quality_managers_are_rejected(String role) {
				UserId user = identities.userHolding(role);

				assertThatExceptionOfType(NotAQualityManagerException.class)
					.isThrownBy(() -> service.createQDoc(aValidCreationRequest(user)));
				assertThat(qdocs.all()).isEmpty();
			}

			@Test
			@DisplayName("A quality manager is accepted")
			void a_quality_manager_is_accepted() {
				UserId manager = identities.qualityManager();

				QDocId id = service.createQDoc(aValidCreationRequest(manager));

				assertThat(qdocs.find(id)).isPresent();
			}

		}

		@Nested
		@DisplayName("A new QDoc carries a document number")
		class ANewQDocCarriesADocumentNumber {

			@Test
			@DisplayName("Number at creation")
			void number_at_creation() {
				UserId manager = identities.qualityManager();

				QDocId id = service.createQDoc(aValidCreationRequest(manager));

				assertThat(qdocs.find(id)).get()
					.extracting(QDoc::documentNumber)
					.isNotNull()
					.satisfies(number -> assertThat(number.value()).isNotBlank());
			}

		}

		@Nested
		@DisplayName("A QDoc is saved and announced together")
		class AQDocIsSavedAndAnnouncedTogether {

			@Test
			@DisplayName("An invalid request leaves no trace")
			void an_invalid_request_leaves_no_trace() {
				UserId manager = identities.qualityManager();

				assertThatExceptionOfType(IncompleteQDocCreationRequestException.class)
					.isThrownBy(() -> service.createQDoc(aRequestNamingNoAuthor(manager)));
				assertThat(qdocs.all()).isEmpty();
				assertThat(events.published).isEmpty();
			}

		}

		@Nested
		@DisplayName("Each quality manager learns of a new QDoc")
		class EachQualityManagerLearnsOfANewQDoc {

			@Test
			@DisplayName("Three quality managers notified")
			void three_quality_managers_notified() {
				UserId first = identities.qualityManager();
				UserId second = identities.qualityManager();
				UserId third = identities.qualityManager();

				QDocId id = service.createQDoc(aValidCreationRequest(first));

				QDoc qdoc = qdocs.find(id).orElseThrow();
				assertThat(notifiedRecipients()).containsExactlyInAnyOrder(recipient(first), recipient(second),
						recipient(third));
				assertThat(notificationSender.delivered).allSatisfy(notification -> assertThat(
						notification.subject() + "\n" + notification.body())
					.contains(qdoc.title().value(), qdoc.documentNumber().value(), first.value()));
			}

			@Test
			@DisplayName("A rejected request notifies nobody")
			void a_rejected_request_notifies_nobody() {
				UserId first = identities.qualityManager();
				identities.qualityManager();
				identities.qualityManager();

				assertThatExceptionOfType(IncompleteQDocCreationRequestException.class)
					.isThrownBy(() -> service.createQDoc(aRequestNamingNoAuthor(first)));
				assertThat(notificationSender.delivered).isEmpty();
			}

		}

		@Test
		@DisplayName("Creating a procedure")
		void creating_a_procedure() {
			UserId manager = identities.qualityManager();
			UserId second = identities.qualityManager();
			UserId third = identities.qualityManager();

			QDocId id = service.createQDoc(new CreateQDoc(manager, new QDocTitle("Supplier audit"),
					new DocumentType("procedure"), List.of(ALICE), List.of(BOB, CAROL), List.of()));

			QDoc qdoc = qdocs.find(id).orElseThrow();
			Version version = qdoc.versions().getFirst();
			assertSoftly(softly -> {
				softly.assertThat(qdoc.status()).isEqualTo(QDocStatus.ACTIVE);
				softly.assertThat(qdoc.documentNumber().value()).isNotBlank();
				softly.assertThat(qdoc.versions()).hasSize(1);
				softly.assertThat(version.number()).isEqualTo(1);
				softly.assertThat(version.status()).isEqualTo(VersionStatus.NEW);
				softly.assertThat(version.contentFiles()).singleElement()
					.satisfies(file -> assertThat(file.text()).isEmpty());
				softly.assertThat(assigned(version, AssignmentRole.AUTHOR)).containsExactly(ALICE);
				softly.assertThat(assigned(version, AssignmentRole.REVIEWER)).containsExactly(BOB, CAROL);
				softly.assertThat(events.published)
					.containsExactly(new QDocCreated(id, qdoc.title(), qdoc.documentNumber(), manager, NOW));
				softly.assertThat(notifiedRecipients())
					.containsExactlyInAnyOrder(recipient(manager), recipient(second), recipient(third));
			});
		}

	}

}
