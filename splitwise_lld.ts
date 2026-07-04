User
Group
Expense
ExpenseService
SplitStrategy
BalanceSheet
SimplifyDebtService
GroupService

enum SplitType {
    EQUAL,
    PERCENTAGE,
}

class User {

    constructor(
        private id: string,
        private name: string,
    ) {}

    public getId(): string {
        return this.id;
    }

    public getName(): string {
        return this.name;
    }
}
class BalanceSheet {

    private totalExpense = 0;
    private totalAmountPaid = 0;
    private balances = new Map<string, number>();

    public addMember(
        memberId: string,
    ): void {

        if (!this.balances.has(memberId)) {
            this.balances.set(memberId, 0);
        }
    }
  
    public addExpense(
        amount: number,
    ): void {

        this.totalExpense += amount;
    }

    public addPaidAmount(
        amount: number,
    ): void {

        this.totalAmountPaid += amount;
    }

    public addBalance(
        memberId: string,
        amount: number,
    ): void {

        const current =
            this.balances.get(memberId) ?? 0;

        this.balances.set(
            memberId,
            current + amount,
        );
    }

    public setBalance(
        memberId: string,
        amount: number,
    ): void {

        this.balances.set(memberId, amount);
    }

    public getBalance(
        memberId: string,
    ): number {

        return this.balances.get(memberId) ?? 0;
    }

    public getBalances(): Map<string, number> {
        return this.balances;
    }

    public getTotalExpense(): number {
        return this.totalExpense;
    }

    public getTotalAmountPaid(): number {
        return this.totalAmountPaid;
    }
}

class Expense {

    constructor(
        private id: string,
        private title: string,
        private description: string,
        private amount: number,
        private paidBy: User,
        private splitMap: Map<string, number>,
        private splitType: SplitType,
    ) {}

    public getId(): string {
        return this.id;
    }

    public getAmount(): number {
        return this.amount;
    }

    public getPaidBy(): User {
        return this.paidBy;
    }

    public getSplitMap(): Map<string, number> {
        return this.splitMap;
    }
}

class Group {

    private participants: User[] = [];
    private expenses: Expense[] = [];
    private balanceSheets = new Map<string, BalanceSheet>();

    constructor(
        private id: string,
        private name: string,
        private description: string,
        users: User[],
        private simplifyDebt = false,
    ) {

        this.participants = [...users];

        for (const user of users) {

            const sheet =
                new BalanceSheet();

            for (const member of users) {
                sheet.addMember(
                    member.getId(),
                );
            }

            this.balanceSheets.set(
                user.getId(),
                sheet,
            );
        }
    }

    public addParticipant(
        user: User,
    ): void {

        this.participants.push(user);

        for (const sheet of this.balanceSheets.values()) {
            sheet.addMember(user.getId());
        }

        const newSheet =
            new BalanceSheet();

        for (const member of this.participants) {
            newSheet.addMember(
                member.getId(),
            );
        }

        this.balanceSheets.set(
            user.getId(),
            newSheet,
        );
    }

    public addExpense(
        expense: Expense,
    ): void {

        this.expenses.push(expense);
    }

    public getBalanceSheet(
        userId: string,
    ): BalanceSheet {

        return this.balanceSheets.get(userId)!;
    }

    public getParticipants(): User[] {
        return this.participants;
    }

    public getExpenses(): Expense[] {
        return this.expenses;
    }

    public shouldSimplify(): boolean {
        return this.simplifyDebt;
    }

    public enableSimplifyDebt(): void {
        this.simplifyDebt = true;
    }

    public getId(): string {
        return this.id;
    }
}

interface SplitStrategy {

    calculateSplit(
        totalAmount: number,
        participants: User[],
        metadata?: any,
    ): Map<string, number>;
}

class EqualSplit implements SplitStrategy {

    public calculateSplit(
        totalAmount: number,
        participants: User[],
    ): Map<string, number> {

        const splitMap =
            new Map<string, number>();

        const amount =
            totalAmount / participants.length;

        for (const participant of participants) {

            splitMap.set(
                participant.getId(),
                amount,
            );
        }

        return splitMap;
    }
}

class PercentageSplit implements SplitStrategy {

    public calculateSplit(
        totalAmount: number,
        participants: User[],
        metadata: any,
    ): Map<string, number> {

        const splitMap =
            new Map<string, number>();

        const percentages =
            metadata.percentages as Map<
                string,
                number
            >;

        let totalPercentage = 0;

        for (const percentage of percentages.values()) {
            totalPercentage += percentage;
        }

        if (totalPercentage !== 100) {
            throw new Error(
                "Percentage should add up to 100",
            );
        }

        for (const participant of participants) {

            const percentage =
                percentages.get(
                    participant.getId(),
                ) ?? 0;

            splitMap.set(
                participant.getId(),
                (totalAmount * percentage) / 100,
            );
        }

        return splitMap;
    }
}

class ExpenseService {

    private splitStrategyRegistry =
        new Map<SplitType, SplitStrategy>();

    constructor() {

        this.splitStrategyRegistry.set(
            SplitType.EQUAL,
            new EqualSplit(),
        );

        this.splitStrategyRegistry.set(
            SplitType.PERCENTAGE,
            new PercentageSplit(),
        );
    }

    public addExpense(
        group: Group,
        expenseId: string,
        title: string,
        description: string,
        amount: number,
        paidBy: User,
        splitType: SplitType,
        metadata?: any,
    ): Expense {

        const strategy =
            this.splitStrategyRegistry.get(
                splitType,
            );

        if (!strategy) {
            throw new Error(
                "Split Strategy Not Supported",
            );
        }

        const splitMap =
            strategy.calculateSplit(
                amount,
                group.getParticipants(),
                metadata,
            );

        const expense =
            new Expense(
                expenseId,
                title,
                description,
                amount,
                paidBy,
                splitMap,
                splitType,
            );

        group.addExpense(expense);
      
        this.updateBalanceSheet(
            group,
            expense,
        );

        return expense;
    }
  
    private updateBalanceSheet(
        group: Group,
        expense: Expense,
    ): void {

        const payer =
            expense.getPaidBy();

        const payerSheet =
            group.getBalanceSheet(
                payer.getId(),
            );

        for (const participant of group.getParticipants()) {

            const sheet =
                group.getBalanceSheet(
                    participant.getId(),
                );

            sheet.addExpense(
                expense.getAmount(),
            );
        }

        payerSheet.addPaidAmount(
            expense.getAmount(),
        );

        for (const [
            memberId,
            splitAmount,
        ] of expense.getSplitMap()) {

            if (
                memberId === payer.getId()
            ) {
                continue;
            }
            payerSheet.addBalance(
                memberId,
                splitAmount,
            );

            const memberSheet =
                group.getBalanceSheet(
                    memberId,
                );

            memberSheet.addBalance(
                payer.getId(),
                -splitAmount,
            );
        }
    }
}

class SimplifyDebtService {

    public simplify(
        group: Group,
    ): void {

        const participants = group.getParticipants();
        const netBalance = new Map<string, number>();

        for (const user of participants) {

            const sheet =
                group.getBalanceSheet(
                    user.getId(),
                );

            let balance = 0;

            for (const amount of sheet
                .getBalances()
                .values()) {

                balance += amount;
            }

            netBalance.set(
                user.getId(),
                balance,
            );
        }

        for (const user of participants) {

            const sheet =
                group.getBalanceSheet(
                    user.getId(),
                );

            for (const member of participants) {

                sheet.setBalance(
                    member.getId(),
                    0,
                );
            }
        }

        while (true) {

            let creditorId = "";
            let debtorId = "";

            let maxCredit = 0;
            let maxDebt = 0;

            for (const [
                userId,
                amount,
            ] of netBalance) {

                if (amount > maxCredit) {

                    maxCredit = amount;
                    creditorId = userId;
                }

                if (amount < maxDebt) {

                    maxDebt = amount;
                    debtorId = userId;
                }
            }

            if (
                maxCredit === 0 &&
                maxDebt === 0
            ) {
                break;
            }

            const settleAmount =
                Math.min(
                    maxCredit,
                    -maxDebt,
                );

            const creditorSheet =
                group.getBalanceSheet(
                    creditorId,
                );

            creditorSheet.addBalance(
                debtorId,
                settleAmount,
            );

            const debtorSheet =
                group.getBalanceSheet(
                    debtorId,
                );

            debtorSheet.addBalance(
                creditorId,
                -settleAmount,
            );

            netBalance.set(
                creditorId,
                maxCredit -
                    settleAmount,
            );

            netBalance.set(
                debtorId,
                maxDebt +
                    settleAmount,
            );
        }
    }
}

class GroupService {

    private groups =
        new Map<string, Group>();
    private userGroups =
        new Map<string, Group[]>();

    constructor(
        private expenseService: ExpenseService,
        private simplifyDebtService: SimplifyDebtService,
    ) {}

    public createGroup(
        id: string,
        name: string,
        description: string,
        users: User[],
    ): Group {

        const group =
            new Group(
                id,
                name,
                description,
                users,
            );

        this.groups.set(
            id,
            group,
        );

        for (const user of users) {

            if (
                !this.userGroups.has(
                    user.getId(),
                )
            ) {
                this.userGroups.set(
                    user.getId(),
                    [],
                );
            }

            this.userGroups
                .get(user.getId())!
                .push(group);
        }

        return group;
    }

    public addMember(
        groupId: string,
        user: User,
    ): void {

        const group =
            this.groups.get(groupId);

        if (!group) {
            throw new Error(
                "Group Not Found",
            );
        }

        group.addParticipant(user);

        if (
            !this.userGroups.has(
                user.getId(),
            )
        ) {
            this.userGroups.set(
                user.getId(),
                [],
            );
        }

        this.userGroups
            .get(user.getId())!
            .push(group);
    }

    public addExpense(
        groupId: string,
        expenseId: string,
        title: string,
        description: string,
        amount: number,
        paidBy: User,
        splitType: SplitType,
        metadata?: any,
    ): void {

        const group =
            this.groups.get(groupId);

        if (!group) {
            throw new Error(
                "Group Not Found",
            );
        }

        this.expenseService.addExpense(
            group,
            expenseId,
            title,
            description,
            amount,
            paidBy,
            splitType,
            metadata,
        );

        if (
            group.shouldSimplify()
        ) {
            this.simplifyDebtService
                .simplify(group);
        }
    }

    public enableDebtSimplification(
        groupId: string,
    ): void {

        const group =
            this.groups.get(groupId);

        if (!group) {
            return;
        }

        group.enableSimplifyDebt();

        this.simplifyDebtService
            .simplify(group);
    }

    public showBalance(
        groupId: string,
        userId: string,
    ): void {

        const group =
            this.groups.get(groupId);

        if (!group) {
            return;
        }

        const sheet =
            group.getBalanceSheet(
                userId,
            );

        console.log(
            "------------"
        );

        console.log(
            "Total Expense :",
            sheet.getTotalExpense(),
        );

        console.log(
            "Total Paid :",
            sheet.getTotalAmountPaid(),
        );

        console.log(
            "Balances"
        );

        for (const [
            memberId,
            amount,
        ] of sheet.getBalances()) {

            if (amount === 0) {
                continue;
            }

            if (amount > 0) {

                console.log(
                    `${memberId} owes ${userId} ₹${amount}`,
                );
            } else {

                console.log(
                    `${userId} owes ${memberId} ₹${-amount}`,
                );
            }
        }
    }

    public getGroups(
        userId: string,
    ): Group[] {

        return (
            this.userGroups.get(
                userId,
            ) ?? []
        );
    }
}
