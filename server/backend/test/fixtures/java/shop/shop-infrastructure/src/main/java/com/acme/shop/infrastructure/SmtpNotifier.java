package com.acme.shop.infrastructure;

import com.acme.shop.orders.OrderId;
import vision.noesis.annotations.Behavior;
import vision.noesis.annotations.ExcludeFromScan;
import vision.noesis.annotations.Layer;
import vision.noesis.annotations.OutAdapter;

/** Sends order confirmations by mail. */
@OutAdapter(name = "Mail notifier")
@Layer("Infrastructure")
public class SmtpNotifier {

    @Behavior(name = "Notify customer")
    void send(OrderId id, @ExcludeFromScan String template) {
        System.out.println(template + id);
    }
}
