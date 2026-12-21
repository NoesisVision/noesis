package com.example.qdocmanagement.preparation;

import vision.noesis.annotations.Publisher;

/**
 * Port that publishes the events of the Preparation subsystem to the other
 * subsystems.
 */
@Publisher
public interface PreparationEventPublisher {

	/**
	 * Publishes a QDocCreated event to the subscribing subsystems.
	 * @param event the event to publish
	 */
	void publish(QDocCreated event);

}
