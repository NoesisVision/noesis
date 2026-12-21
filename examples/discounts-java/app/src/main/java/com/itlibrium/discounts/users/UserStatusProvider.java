package com.itlibrium.discounts.users;

import vision.noesis.annotations.OutAdapter;

@OutAdapter
public class UserStatusProvider {

    public UserStatus getFor(UserId userId) {
        return new UserStatus(false);
    }
}
