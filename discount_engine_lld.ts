enum CouponType {
    FLAT,
    PERCENTAGE,
    BUY_X_GET_Y,
    FREE_DELIVERY
}

enum RuleType {
    EXPIRY,
    MIN_CART,
    TOTAL_USAGE,
    PER_USER_USAGE,
    CATEGORY,
    PRODUCT,
    FIRST_ORDER,
    WEEKEND
}

class Customer {

    constructor(
        public id: string,
        public name: string,
    ) {}
}

class Product {

    constructor(
        public id: string,
        public name: string,
        public category: string,
        public price: number,
    ) {}
}

class CartItem {

    constructor(
        public product: Product,
        public quantity: number,
    ) {}

}

class Cart {

    constructor(

        public customer: Customer,

        public items: CartItem[],

        public subtotal: number,

        public deliveryCharge: number,

    ) {}

}

class RuleConfig {

    constructor(

        public type: RuleType,

        /*
            value depends on rule

            MIN_CART -> 500

            CATEGORY -> FOOD

            EXPIRY -> Date

            USER_LIMIT -> 2
        */

        public value: any,

    ) {}

}

interface DiscountStrategy {

    calculateDiscount(

        coupon: Coupon,

        cart: Cart,

    ): number;

}

class FlatDiscountStrategy
implements DiscountStrategy {

    calculateDiscount(coupon, cart) {

        return coupon.discountValue;

    }

}

class PercentageDiscountStrategy
implements DiscountStrategy {

    calculateDiscount(coupon, cart) {

        return

            cart.subtotal

            *

            coupon.discountValue

            /100;

    }

}

class BuyXGetYStrategy
implements DiscountStrategy {

    calculateDiscount(coupon, cart) {
        // calculate/add free items
        return 0;
    }

}

class FreeDeliveryStrategy
implements DiscountStrategy {

    calculateDiscount(coupon, cart) {

        return cart.deliveryCharge;

    }

}

class CouponCampaign {

    constructor(

        public id: string,
        public name: string,
        public campaignRules: RuleConfig[],
        public strategy: DiscountStrategy,

    ) {}

}

class Coupon {

    constructor(

        public code: string,
        public campaign: CouponCampaign,
        public discountValue: number,
        public couponRules: RuleConfig[],
        public usedCount: number,

    ) {}

}

interface Rule {

    validate(
        config: RuleConfig,
        coupon: Coupon,
        cart: Cart,
    ): boolean;

}

class ExpiryRule implements Rule {

    validate(config,coupon,cart){
        return new Date() < config.value;
    }

}

class MinimumCartRule implements Rule {

    validate(config,coupon,cart){
        return cart.subtotal >= config.value;
    }

}

class TotalUsageRule implements Rule {

    validate(config,coupon,cart){
        return coupon.usedCount < config.value;
    }

}

class PerUserUsageRule implements Rule {

    validate(config,coupon,cart){

        // query customer usage

        return true;

    }

}

class CategoryRule implements Rule {

    validate(config,coupon,cart){

        for(const item of cart.items){
            if(item.product.category  == config.value)
                return true;
        }
        return false;

    }

}

class ProductRule
implements Rule {

    validate(config,coupon,cart){

        for(const item of cart.items){
            if(item.product.id == config.value)
                return true;
        }
        return false;

    }

}

class FirstOrderRule implements Rule {

    validate(config,coupon,cart){

        // query customer order history

        return true;

    }

}

class WeekendRule implements Rule {

    validate(config,coupon,cart){

        // Saturday Sunday check

        return true;

    }

}

class RuleEngine {

    registry =
        new Map<RuleType,Rule>();

    constructor(){

        registry.set(
            RuleType.EXPIRY,
            new ExpiryRule(),
        );

        registry.set(
            RuleType.MIN_CART,
            new MinimumCartRule(),
        );

        registry.set(
            RuleType.TOTAL_USAGE,
            new TotalUsageRule(),
        );

        registry.set(
            RuleType.PER_USER_USAGE,
            new PerUserUsageRule(),
        );

        registry.set(
            RuleType.CATEGORY,
            new CategoryRule(),
        );

        registry.set(
            RuleType.PRODUCT,
            new ProductRule(),
        );

        registry.set(
            RuleType.FIRST_ORDER,
            new FirstOrderRule(),
        );

        registry.set(
            RuleType.WEEKEND,
            new WeekendRule(),
        );

    }

    validate(

        rules: RuleConfig[],

        coupon: Coupon,

        cart: Cart,

    ){

        for(const config of rules){

            const rule =

                registry.get(
                    config.type,
                );

            if(

                !rule.validate(

                    config,

                    coupon,

                    cart,

                )

            )

                return false;

        }

        return true;

    }

}

class CouponService {

    couponMap =
        new Map<string,Coupon>();

    constructor(

        private ruleEngine: RuleEngine,

    ){}

    createCoupon(coupon){

        couponMap.set(

            coupon.code,

            coupon,

        );

    }
  
    applyCoupon(

        couponCode,

        cart,

    ){

        const coupon =

            couponMap.get(
                couponCode,
            );

        if(!coupon)

            throw Error(
                "Coupon not found",
            );

        const couponValid =

            ruleEngine.validate(

                coupon.couponRules,

                coupon,

                cart,

            );

        if(!couponValid)

            throw Error(
                "Coupon validation failed",
            );

        const campaignValid =

            ruleEngine.validate(

                coupon.campaign.campaignRules,

                coupon,

                cart,

            );

        if(!campaignValid)

            throw Error(
                "Campaign validation failed",
            );

        const discount =

            coupon
                .campaign
                .strategy
                .calculateDiscount(

                    coupon,

                    cart,

                );

        coupon.usedCount++;

        return discount;

    }

}
