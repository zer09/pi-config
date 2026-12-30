// Pi supplies this class at runtime. The test host uses this minimal stand-in.
export class Text {
  private value = "";

  constructor(value = "") {
    this.value = value;
  }

  setText(value: string): void {
    this.value = value;
  }

  render(): string[] {
    return this.value.split("\n");
  }
}
