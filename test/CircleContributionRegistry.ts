import { expect } from "chai";
import { ethers } from "hardhat";
import { anyValue } from "@nomicfoundation/hardhat-chai-matchers/withArgs";

describe("CircleContributionRegistry", function () {
  async function deployFixture() {
    const [owner, writer, outsider] = await ethers.getSigners();
    const registry: any = await ethers.deployContract("CircleContributionRegistry", [writer.address]);
    return { owner, writer, outsider, registry };
  }

  it("records a hashed contribution proof once", async function () {
    const { registry, writer } = await deployFixture();
    const circleKey = ethers.id("circle:family-goals");
    const memberKey = ethers.id("member:demo-user");
    const currencyKey = ethers.id("currency:GBP");
    const settlementRef = ethers.id("settlement:provider-event-1");

    await expect(registry.connect(writer).recordContribution(circleKey, memberKey, 3, 10_000, currencyKey, settlementRef))
      .to.emit(registry, "ContributionRecorded")
      .withArgs(circleKey, memberKey, settlementRef, 3, 10_000, currencyKey, writer.address, anyValue);
    expect(await registry.recordedSettlement(settlementRef)).to.equal(true);
  });

  it("rejects unauthorized writers and duplicate provider settlements", async function () {
    const { registry, writer, outsider } = await deployFixture();
    const circleKey = ethers.id("circle:family-goals");
    const memberKey = ethers.id("member:demo-user");
    const currencyKey = ethers.id("currency:GBP");
    const settlementRef = ethers.id("settlement:provider-event-2");

    await expect(registry.connect(outsider).recordContribution(circleKey, memberKey, 3, 10_000, currencyKey, settlementRef))
      .to.be.revertedWithCustomError(registry, "NotWriter");
    await registry.connect(writer).recordContribution(circleKey, memberKey, 3, 10_000, currencyKey, settlementRef);
    await expect(registry.connect(writer).recordContribution(circleKey, memberKey, 3, 10_000, currencyKey, settlementRef))
      .to.be.revertedWithCustomError(registry, "DuplicateSettlement")
      .withArgs(settlementRef);
  });

  it("lets only the owner rotate the relayer", async function () {
    const { registry, owner, outsider } = await deployFixture();
    await expect(registry.connect(outsider).setWriter(outsider.address, true)).to.be.revertedWithCustomError(registry, "NotOwner");
    await expect(registry.connect(owner).setWriter(outsider.address, true)).to.emit(registry, "WriterUpdated").withArgs(outsider.address, true);
    expect(await registry.isWriter(outsider.address)).to.equal(true);
  });
});
