package com.example.qdocmanagement.preparation;

import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

import static com.example.qdocmanagement.preparation.PreparationFixtures.ALICE;
import static com.example.qdocmanagement.preparation.PreparationFixtures.BOB;
import static com.example.qdocmanagement.preparation.PreparationFixtures.CAROL;
import static com.example.qdocmanagement.preparation.PreparationFixtures.DAVE;
import static com.example.qdocmanagement.preparation.PreparationFixtures.assigned;
import static org.assertj.core.api.Assertions.assertThat;

class VersionTest {

	@Nested
	@DisplayName("createFirst")
	class CreateFirstTests {

		@Nested
		@DisplayName("Version 1 starts with the status new")
		class Version1StartsWithTheStatusNew {

			@Test
			@DisplayName("One version, numbered 1, new")
			void one_version_numbered_1_new() {
				Version version = Version.createFirst(List.of(ALICE), List.of(), List.of());

				assertThat(version.number()).isEqualTo(1);
				assertThat(version.status()).isEqualTo(VersionStatus.NEW);
			}

		}

		@Nested
		@DisplayName("Version 1 holds one empty content file")
		class Version1HoldsOneEmptyContentFile {

			@Test
			@DisplayName("Empty content file")
			void empty_content_file() {
				Version version = Version.createFirst(List.of(ALICE), List.of(), List.of());

				assertThat(version.contentFiles()).singleElement()
					.satisfies(file -> assertThat(file.text()).isEmpty());
			}

		}

		@Nested
		@DisplayName("The named authors are assigned to version 1")
		class TheNamedAuthorsAreAssignedToVersion1 {

			@Test
			@DisplayName("Authors assigned")
			void authors_assigned() {
				Version version = Version.createFirst(List.of(ALICE, BOB), List.of(), List.of());

				assertThat(assigned(version, AssignmentRole.AUTHOR)).containsExactly(ALICE, BOB);
			}

		}

		@Nested
		@DisplayName("The named reviewers are assigned to version 1")
		class TheNamedReviewersAreAssignedToVersion1 {

			@Test
			@DisplayName("Two reviewers")
			void two_reviewers() {
				Version version = Version.createFirst(List.of(ALICE), List.of(CAROL, DAVE), List.of());

				assertThat(assigned(version, AssignmentRole.REVIEWER)).containsExactly(CAROL, DAVE);
			}

			@Test
			@DisplayName("No reviewer")
			void no_reviewer() {
				Version version = Version.createFirst(List.of(ALICE), List.of(), List.of());

				assertThat(assigned(version, AssignmentRole.REVIEWER)).isEmpty();
			}

		}

		@Nested
		@DisplayName("The named approvers are assigned to version 1")
		class TheNamedApproversAreAssignedToVersion1 {

			@Test
			@DisplayName("Two approvers")
			void two_approvers() {
				Version version = Version.createFirst(List.of(ALICE), List.of(), List.of(CAROL, DAVE));

				assertThat(assigned(version, AssignmentRole.APPROVER)).containsExactly(CAROL, DAVE);
			}

			@Test
			@DisplayName("No approver")
			void no_approver() {
				Version version = Version.createFirst(List.of(ALICE), List.of(), List.of());

				assertThat(assigned(version, AssignmentRole.APPROVER)).isEmpty();
			}

		}

	}

}
