package com.acme.shop.orders;

import vision.noesis.annotations.Dto;
import vision.noesis.annotations.ExcludeFromScan;
import vision.noesis.annotations.IsNotSourceOfTruth;
import vision.noesis.annotations.Layer;

/** What a customer sees of an order: a copy of the order's data. */
@Dto
@Layer("Application")
public record OrderSummary(OrderId id, @IsNotSourceOfTruth Money total, @ExcludeFromScan String traceId) {}
