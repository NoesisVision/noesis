package com.example.qdocmanagement.preparation;

import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

import static com.example.qdocmanagement.preparation.PreparationFixtures.ALICE;
import static com.example.qdocmanagement.preparation.PreparationFixtures.MANAGER;
import static com.example.qdocmanagement.preparation.PreparationFixtures.aTitle;
import static com.example.qdocmanagement.preparation.PreparationFixtures.procedure;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatExceptionOfType;

class CreateQDocTest {

	@Nested
	@DisplayName("A creation request names a title, a document type and at least one author")
	class ACreationRequestNamesATitleADocumentTypeAndAtLeastOneAuthor {

		@Test
		@DisplayName("No title")
		void no_title() {
			assertThatExceptionOfType(IncompleteQDocCreationRequestException.class)
				.isThrownBy(() -> new CreateQDoc(MANAGER, null, procedure(), List.of(ALICE), List.of(), List.of()))
				.withMessageContaining("title");
		}

		@Test
		@DisplayName("No document type")
		void no_document_type() {
			assertThatExceptionOfType(IncompleteQDocCreationRequestException.class)
				.isThrownBy(() -> new CreateQDoc(MANAGER, aTitle(), null, List.of(ALICE), List.of(), List.of()))
				.withMessageContaining("document type");
		}

		@Test
		@DisplayName("No author")
		void no_author() {
			assertThatExceptionOfType(IncompleteQDocCreationRequestException.class)
				.isThrownBy(() -> new CreateQDoc(MANAGER, aTitle(), procedure(), List.of(), List.of(), List.of()))
				.withMessageContaining("author");
		}

		@Test
		@DisplayName("All mandatory data")
		void all_mandatory_data() {
			CreateQDoc request = new CreateQDoc(MANAGER, aTitle(), procedure(), List.of(ALICE), null, null);

			assertThat(request.authors()).containsExactly(ALICE);
			assertThat(request.reviewers()).isEmpty();
			assertThat(request.approvers()).isEmpty();
		}

	}

}
