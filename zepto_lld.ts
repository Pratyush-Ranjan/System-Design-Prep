Inventory Management System
Customer
Cart
CartItem
Order
OrderItem
DeliveryPartner
OrderService
DriverService
DriverAssignmentStrategy
OrderAllocationStrategy

class Customer{

    constructor(

        public id: string,

        public name: string,

        public location: Location,

    ){}

}

class CartItem{

    constructor(

        public sku: string,

        public quantity: number,

    ){}

}

class Cart{

    constructor(

        public customer: Customer,

        public items: CartItem[],

    ){}

}

enum OrderStatus{

    CREATED,

    CONFIRMED,

    PACKING,

    OUT_FOR_DELIVERY,

    DELIVERED,

    CANCELLED

}

class OrderItem{

    constructor(

        public sku: string,

        public quantity: number,

    ){}

}

class Order{

    constructor(

        public id: string,

        public customer: Customer,

        public warehouse: Warehouse,

        public items: OrderItem[],

        public status: OrderStatus,

        public childOrders: Order[] = [],

    ){}

}

class DeliveryPartner{

    constructor(

        public id: string,

        public name: string,

        public location: Location,

        public available: boolean,

    ){}

}

interface DriverAssignmentStrategy{

    assignDriver(

        warehouse: Warehouse,

        customer: Customer,

        drivers: DeliveryPartner[],

    ): DeliveryPartner;

}

class NearestDriverStrategy
implements DriverAssignmentStrategy{

}

class DriverService{

    public drivers =
        new Map<string,DeliveryPartner>();

    constructor(

        public strategy:
        DriverAssignmentStrategy,

    ){}

    assignDriver(

        warehouse,

        customer,

    ){

        return this.strategy.assignDriver(

            warehouse,

            customer,

            Array.from(
                this.drivers.values()
            )

        );

    }

}

interface OrderAllocationStrategy{

    allocate(

        cart: Cart,

        warehouseService:
        WarehouseService,

    ): Map<Warehouse,OrderItem[]>;

}

interface OrderAllocationStrategy {

    allocate(

        cart: Cart,

        warehouseService: WarehouseService,

        inventoryService: InventoryService,

    ): Map<Warehouse, OrderItem[]>;

}

class NearestWarehouseAllocationStrategy
implements OrderAllocationStrategy {

    allocate(
        cart: Cart,
        warehouseService: WarehouseService,
        inventoryService: InventoryService,
    ): Map<Warehouse, OrderItem[]> {

        const allocation =
            new Map<Warehouse, OrderItem[]>();

        for (const cartItem of cart.items) {

            let remainingQuantity =
                cartItem.quantity;

            const warehouses =
                warehouseService
                    .getWarehousesSortedByDistance(
                        cart.customer.location,
                    );

            for (const warehouse of warehouses) {

                if (remainingQuantity == 0)
                    break;

                const inventoryItem =
                    warehouse.inventory
                        .getInventoryItem(
                            cartItem.sku,
                        );

                if (!inventoryItem)
                    continue;

                const availableQuantity =
                    inventoryItem
                        .getAvailableQuantity();

                if (availableQuantity == 0)
                    continue;

                const allocatedQuantity =
                    Math.min(

                        remainingQuantity,

                        availableQuantity,

                    );

                if (
                    !allocation.has(
                        warehouse,
                    )
                ) {

                    allocation.set(
                        warehouse,
                        [],
                    );

                }

                allocation
                    .get(warehouse)!
                    .push(

                        new OrderItem(

                            cartItem.sku,

                            allocatedQuantity,

                        )

                    );

                remainingQuantity -=
                    allocatedQuantity;

            }

            if (remainingQuantity > 0) {

                throw new Error(
                    "Insufficient inventory"
                );

            }

        }

        return allocation;

    }

}

class OrderService{

    constructor(

        private allocationStrategy:
        OrderAllocationStrategy,

        private inventoryService:
        InventoryService,

        private warehouseService:
        WarehouseService,

        private driverService:
        DriverService,

    ){}

    placeOrder(

        cart: Cart,

    ){

        const allocation =

            allocationStrategy.allocate(

                cart,

                warehouseService,

            );

        const parentOrder = new Order(...);

        for(

            const

            [warehouse,items]

            of

            allocation

        ){

            for(
                const item
                of items
            ){

                inventoryService
                .reserveStock(

                    warehouse.inventory,

                    item.sku,

                    item.quantity,

                );

            }

            const childOrder =

                new Order(

                    ...

                    warehouse,

                    items,

                );

            const driver =

                driverService.assignDriver(

                    warehouse,

                    cart.customer,

                );

            parentOrder
                .childOrders
                .push(childOrder);

        }

        return parentOrder;

    }

}
