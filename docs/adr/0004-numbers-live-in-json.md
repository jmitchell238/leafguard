# ADR 0004 — The numbers live in JSON

Status: Accepted. Built in step 1.1 (`lg-gj5.4`).

## What we decided

Friend prices, gloop hit points, round schedules, Easy and Normal, and the meadow all live in `data/`. Code loads them and checks them. Code does not hide a second copy of a balance number.

## Why

The numbers are a first try. James will change them after Anakin plays. A number in code and a number in a file will drift, and a test will then "fix" the game.

## What this means

`src/data` validates on load and names the file and the id when something is wrong. If a test fails because of a number in `data/`, stop and tell James. Do not edit the data to make the test pass.

The 40-round total, counting a helmet as double hit points on that layer, is 13816.
