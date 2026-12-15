package com.itlibrium.discounts.calculation;

import vision.noesis.annotations.ValueObject;

import lombok.Getter;

@ValueObject
class DiscountAmount {
    @Getter
    Discount appliedDiscount;


}
