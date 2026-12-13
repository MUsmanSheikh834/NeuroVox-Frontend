import { expect, test } from "@playwright/test";

test.describe("NeuroVox 6-Screen End-to-End Workstation Suite", () => {
  test("navigates across all 6 screens and verifies live FastAPI backend integration", async ({
    page,
  }) => {
    // 1. Overview / Landing Screen
    await page.goto("/en");
    await expect(
      page.getByRole("heading", {
        name: /Privacy-Aware Radiogenomic AI for 3D Brain Tumor Analysis/i,
      })
    ).toBeVisible();
    await expect(
      page.getByText(/Research Prototype Only — Not for Clinical Diagnosis/i).first()
    ).toBeVisible();
    await expect(page.getByText(/FastAPI Backend: Ready/i)).toBeVisible({ timeout: 15_000 });

    // 2. 3D MRI & Segmentation Workspace
    await page
      .getByRole("navigation", { name: "Primary views" })
      .getByRole("link", { name: "3D Workspace", exact: true })
      .click();
    await expect(page).toHaveURL(/\/workspace/);
    await expect(page.getByText("3D Volumetric Render")).toBeVisible();
    await expect(page.getByText("3D Segmentation Metrics")).toBeVisible();
    await expect(page.getByText("Molecular Snapshot (WHO 2021)")).toBeVisible();

    // Switch patient case & modality and trigger live pipeline run
    await page.getByRole("button", { name: /TCGA-02-0047/i }).click();
    await page.getByRole("radio", { name: "FLAIR" }).click();
    await page.getByRole("button", { name: /Run Pipeline/i }).click();
    await expect(page.getByText(/Inference Complete/i)).toBeVisible({ timeout: 15_000 });

    // 3. Compression & Reconstruction Lab
    await page
      .getByRole("navigation", { name: "Primary views" })
      .getByRole("link", { name: "Compression Lab", exact: true })
      .click();
    await expect(page).toHaveURL(/\/compression/);
    await expect(
      page.getByRole("heading", { name: /Rate–Distortion vs. Segmentation Retention Curve/i })
    ).toBeVisible();
    await page.getByRole("radio", { name: /High Fidelity \(8x\)/i }).click();
    await page.getByRole("button", { name: /Run Encode\/Decode/i }).click();
    await expect(page.getByRole("radio", { name: /High Fidelity \(8x\)/i })).toHaveAttribute(
      "aria-checked",
      "true"
    );
    await expect(page.getByText(/^\d+\.\dx$/).first()).toBeVisible({ timeout: 15_000 });

    // 4. Federated Learning Monitor
    await page
      .getByRole("navigation", { name: "Primary views" })
      .getByRole("link", { name: "Federated Learning", exact: true })
      .click();
    await expect(page).toHaveURL(/\/federated/);
    await expect(
      page.getByRole("heading", {
        name: /Simulated Hospital Client Topology \(Flower \+ Docker\)/i,
      })
    ).toBeVisible();
    await expect(page.getByText(/Hospital A \(BraTS-Core\)/i)).toBeVisible({ timeout: 15_000 });

    // 5. Molecular ID & Synthetic Bridge
    await page
      .getByRole("navigation", { name: "Primary views" })
      .getByRole("link", { name: "Molecular & Bridge", exact: true })
      .click();
    await expect(page).toHaveURL(/\/molecular/);
    await expect(
      page.getByRole("heading", {
        name: /Cross-Dataset Synthetic Bridge Ablation \(Real Biopsy Holdout\)/i,
      })
    ).toBeVisible();
    await expect(page.getByText("Holdout n=186")).toBeVisible({ timeout: 15_000 });

    // 6. Datasets, Splits & Reports
    await page
      .getByRole("navigation", { name: "Primary views" })
      .getByRole("link", { name: "Datasets & Reports", exact: true })
      .click();
    await expect(page).toHaveURL(/\/datasets/);
    await expect(
      page.getByRole("heading", { name: /Dataset Registry & Access Audit/i })
    ).toBeVisible();
    await expect(
      page.getByText(/0 Patient Overlap Detected Across Splits & Cross-Dataset Cohorts/i)
    ).toBeVisible({ timeout: 15_000 });
  });
});
