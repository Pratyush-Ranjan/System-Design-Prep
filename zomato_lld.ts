Functional Requirements
  Customer registration
  Restaurant registration
  Restaurant can add/update menu
  Customer searches restaurants
  Customer adds food items to cart
  Apply coupon
  Place order
  Payment
  Restaurant accepts/rejects order
  Assign delivery partner
  Track order status
  Order history

User
RestaurantOwner
Customer
Restaurant
MenuItem
Cart
CartItem
Order
DeliveryPartner
RestaurantService
CartService
OrderService
DeliveryService
CouponService
NotificationService
PaymentStrategy (upi,card,netbanking)
PricingStrategy (normal, night, surge)
DeliveryAssignmentStrategy (nearest, highlyrated)

enum FoodCategory{
    VEG,
    NON_VEG,
    DESSERT,
    DRINK
}

enum OrderStatus{
    CREATED,
    ACCEPTED,
    PREPARING,
    READY_FOR_PICKUP,
    PICKED_UP,
    DELIVERED,
    CANCELLED
}

enum RestaurantStatus{
    OPEN,
    CLOSED
}

enum DeliveryStatus{
    AVAILABLE,
    BUSY
}

class User{
    constructor(
        public id:string,
        public name:string,
        public address:Location,
    ){}
}
class Customer extends User{}
class RestaurantOwner extends User{}

class MenuItem{
    constructor(
        public id:string,
        public name:string,
        public price:number,
        public category:FoodCategory,
        public available:boolean,
    ){}
}
class Restaurant{
    public menu = new Map<string,MenuItem>();
    constructor(
        public id:string,
        public name:string,
        public owner:RestaurantOwner,
        public rating:number,
        public location:Location,
        public status:RestaurantStatus,
    ){}
}
class CartItem{
    constructor(
        public item:MenuItem,
        public quantity:number,
    ){}
}
class Cart{
    public items:CartItem[]=[];
    constructor(
        public customer:Customer,
        public restaurant:Restaurant,
    ){}
}
class Order{
    constructor(
        public id:string,
        public customer:Customer,
        public restaurant:Restaurant,
        public items:CartItem[],
        public amount:number,
        public status:OrderStatus,
        public deliveryPartner?:DeliveryPartner,
    ){}
}
class DeliveryPartner extends User{
    constructor(
        id:string,
        name:string,
        address:Location,
        public rating:number,
        public status:DeliveryStatus,
    ){
        super(id,name,address);
    }
}

class RestaurantService {
    restaurantMap: Map<restaurantId, Restaurant>
    cityRestaurantMap: Map<city, Restaurant[]>

    registerRestaurant(restaurant)
    addMenuItem(restaurantId, menuItem)
    updateMenuItem(restaurantId, menuItem)
    getRestaurant(restaurantId)
    searchRestaurant(city): Restaurant[]
}
class CartService {

    customerCart: Map<customerId, Cart>

    addItem(customer, restaurant, menuItem, quantity){
        // if cart belongs to another restaurant
        // either clear cart or throw error
        // add item
        // increase quantity if already present
    }
    removeItem(customer, menuItem)
    clearCart(customer)
    calculateSubTotal(customer){

        amount = 0

        for every item

            amount +=
                quantity * item.price

        return amount
    }
    getCart(customer)
}
class CouponService{
    couponRegistry
  
    applyCoupon(couponCode, subtotal){
        coupon = registry.get(couponCode)
        if invalid
            return subtotal
        return subtotal - coupon.getDiscount()
    }
}
class OrderService{

    orderMap
    customerOrders
    restaurantOrders
    cartService
    paymentRegistry
    couponService
    deliveryService
    pricingStrategy
    notificationService

    placeOrder(

        customer,

        paymentMode,

        couponCode

    ){

        cart =
            cartService.getCart()

        if empty

            throw error

        --------------------------

        subtotal =
            cartService.calculateSubtotal()

        subtotal =
            couponService.applyCoupon()

        total =
            pricingStrategy.calculatePrice()

        --------------------------

        payment =
            paymentRegistry.get(paymentMode)

        success =
            payment.pay(total)

        if payment failed

            throw error

        --------------------------

        order =
            new Order()

        store order

        clear cart

        --------------------------

        notify restaurant

        --------------------------

        partner =
            deliveryService.assignPartner()

        order.partner = partner

        --------------------------

        notify customer

        return order

    }

    ------------------------------------------------

    updateOrderStatus(

        order,

        status

    ){

        order.status = status

        notificationService.notify()

    }

    ------------------------------------------------

    cancelOrder(order){

        order.status = CANCELLED

        refund()

        notify()

    }

}
class NotificationService{
    notifyCustomer()
    notifyRestaurant()
    notifyDeliveryPartner()
}
class SearchService{

    restaurantService

    search(
        city,
        foodCategory,
        rating
    ){

        restaurants = restaurantService.search(city)

        filter

        return restaurants

    }
}
interface PaymentStrategy{
    pay(amount)
}
interface PricingStrategy{
    calculatePrice(subtotal)
}
interface DeliveryAssignmentStrategy{
    assign(partners, restaurant)
}
