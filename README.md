# LPU Lost and Found

A digital Lost and Found management system designed to make reporting, searching, and recovering lost items easier at Lovely Professional University (LPU).

## About the Project

LPU has a large campus, making it difficult for students to recover lost belongings. Traditional lost-and-found methods often depend on physical security desks, manual registers, and WhatsApp messages.

**LPU Lost and Found** proposes a simple digital platform where students can report found items, search for missing belongings, and securely verify ownership before collecting an item.

## Key Features

- **Report Found Items:** Students can submit details and photos of found belongings.
- **Search Lost Items:** Search and filter reported items.
- **Secure Claim Verification:** Owners must provide a hidden identifying detail to support ownership verification.
- **Security Desk Dashboard:** Security staff can review, approve, or reject claims.
- **Digital Claim Pass:** Generates a claim pass for approved verification.
- **Digital Return Receipt:** Creates a receipt after successful handover.
- **QR Code Demonstration:** Includes a simulated QR-based security desk workflow.
- **Local Data Storage:** Uses browser localStorage to retain prototype data.

## How It Works

1. A student finds an item and reports it through the platform.
2. The item receives a unique reference ID.
3. Another student searches the listings for their lost belonging.
4. The student submits a private identifying detail to verify ownership.
5. Security staff review the claim.
6. After approval, the student collects the item and receives a digital return receipt.

## Technology Stack

- HTML5
- CSS3
- JavaScript
- Browser localStorage
- SVG graphics

## Project Structure

```text
LPU-Lost-and-Found/
│
├── index.html
├── style.css
├── script.js
├── LPU_Lost_Found_Receipt.pdf
│
└── assets/
    ├── logo.svg
    ├── qr-block34.svg
    ├── item-wallet.svg
    ├── item-idcard.svg
    ├── item-bottle.svg
    ├── item-earphones.svg
    ├── item-notebook.svg
    ├── item-keys.svg
    ├── item-phone.svg
    └── item-placeholder.svg
```

## Run Locally

1. Download or clone this repository.
2. Open the project folder.
3. Open `index.html` in a web browser.

Alternatively, use the VS Code Live Server extension.

## Live Demo

[Open LPU Lost and Found](https://harsh2677.github.io/lpu-lost-and-found/)

## Project Limitations

This is an academic demonstration prototype.

- Data is stored locally in the browser and is not synchronized between different devices.
- QR scanning is simulated.
- University Management System (UMS) integration is not currently connected.
- Claim verification is demonstrated through sample data and prototype workflows.

## Project Purpose

This project was developed as part of a Design Thinking activity to explore a student-friendly, accessible, and efficient solution to the lost-and-found problem on the LPU campus.

**Project Name:** LPU Lost and Found  
**Institution:** Lovely Professional University (LPU)  
**Project Type:** Design Thinking – Interactive Prototype
