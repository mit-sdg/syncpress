const NOT_ACTIVE = "There is no such active delivery.";

export class BeginDeliveryActive extends Error {
  constructor() {
    super("A delivery is already active.");
    this.name = "BeginDeliveryActive";
  }
}

export class InterruptDeliveryNotActive extends Error {
  constructor() {
    super(NOT_ACTIVE);
    this.name = "InterruptDeliveryNotActive";
  }
}

export class CheckDeliveryNotActive extends Error {
  constructor() {
    super(NOT_ACTIVE);
    this.name = "CheckDeliveryNotActive";
  }
}

export class SettleDeliveryNotActive extends Error {
  constructor() {
    super(NOT_ACTIVE);
    this.name = "SettleDeliveryNotActive";
  }
}

type ActiveDelivery = { delivery: string; interrupted: boolean; purpose: string };

/** Track the active aggregate delivery without interpreting its purpose. */
export class DeliveryArbitrationConcept {
  #active: ActiveDelivery | undefined;
  #next = 0n;

  begin({ purpose }: { purpose: string }) {
    if (this.#active !== undefined) throw new BeginDeliveryActive();
    const delivery = `delivery:${++this.#next}`;
    this.#active = { delivery, interrupted: false, purpose };
    return { delivery };
  }

  interrupt({ delivery }: { delivery: string }) {
    const active = this.#active;
    if (active === undefined || active.delivery !== delivery) throw new InterruptDeliveryNotActive();
    const changed = !active.interrupted;
    active.interrupted = true;
    return { delivery, changed };
  }

  check({ delivery }: { delivery: string }) {
    const active = this.#active;
    if (active === undefined || active.delivery !== delivery) throw new CheckDeliveryNotActive();
    return { delivery, interrupted: active.interrupted };
  }

  settle({ delivery }: { delivery: string }) {
    const active = this.#active;
    if (active === undefined || active.delivery !== delivery) throw new SettleDeliveryNotActive();
    this.#active = undefined;
    return { delivery, interrupted: active.interrupted };
  }

  _delivery({ delivery }: { delivery: string }): { interrupted: boolean }[] {
    const active = this.#active;
    return active !== undefined && active.delivery === delivery ? [{ interrupted: active.interrupted }] : [];
  }

  _active(): ActiveDelivery[] {
    return this.#active === undefined ? [] : [{ ...this.#active }];
  }
}
