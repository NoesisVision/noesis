package com.itlibrium.discounts;

import com.itlibrium.discounts.calculation.DiscountCalculation;
import com.itlibrium.discounts.calculation.DiscountPolicyFactory;
import com.itlibrium.discounts.calculation.DiscountsConfigProvider;
import com.itlibrium.discounts.offers.Offer;
import com.itlibrium.discounts.offers.Product;
import com.itlibrium.discounts.users.UserId;
import com.itlibrium.discounts.users.UserStatusProvider;
import io.vavr.collection.List;

import java.util.UUID;

public class App {
    public String getGreeting() {
        return "Hello World!";
    }

    public static void main(String[] args) {
        DiscountCalculation discountCalculation = new DiscountCalculation(
            new DiscountPolicyFactory(
                new DiscountsConfigProvider(), new UserStatusProvider()
            )
        );
        discountCalculation.calculate(new Offer(List.of(new Product())), new UserId(UUID.randomUUID()));
    }
}



