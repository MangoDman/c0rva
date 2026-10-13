# Architecture Decisions

## Decision log

This document records key system decisions that shape the architecture of C0RVA.

## Current decisions

### Local-first by default

C0RVA prefers local execution and local context to keep data handling transparent and privacy-aware.

### Capability-based composition

Functionality is designed as modular, composable capabilities rather than monolithic features.

### Explicit control and permissioning

User approval and policy constraints are part of execution flow, not an afterthought.

### Observability over opacity

The system should offer clear traces of actions, status changes, and policy decisions.
