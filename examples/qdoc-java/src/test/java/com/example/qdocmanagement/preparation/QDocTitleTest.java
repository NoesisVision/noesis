package com.example.qdocmanagement.preparation;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThatExceptionOfType;

class QDocTitleTest {

	@Nested
	@DisplayName("A title is never blank")
	class ATitleIsNeverBlank {

		@Test
		@DisplayName("Blank title")
		void blank_title() {
			assertThatExceptionOfType(BlankQDocTitleException.class).isThrownBy(() -> new QDocTitle("   "));
		}

	}

}
