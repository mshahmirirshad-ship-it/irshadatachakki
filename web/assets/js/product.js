/* Product page: quantity, running total and the WhatsApp order. */

(function () {
  "use strict";

  var WHATSAPP = "923083375611";
  var CALL_TEXT = "+92 308 3375611";

  var form = document.querySelector("[data-order]");
  if (!form) return;

  var price = Number(form.getAttribute("data-price")) || 0;
  var unit = form.getAttribute("data-unit") || "kg";
  var item = form.getAttribute("data-item") || "";
  var maxQty = Number(form.getAttribute("data-max")) || 0;
  var pricedByKg = unit === "g";
  var rate = pricedByKg ? price / 1000 : price;
  var rateUnit = pricedByKg ? "kg" : unit;
  var maxLabel =
    pricedByKg && maxQty >= 1000 ? maxQty / 1000 + " kg" : maxQty + " " + unit;
  var deliveryRate = Number(form.getAttribute("data-delivery")) || 0;
  var deliveryStep = Number(form.getAttribute("data-delivery-step")) || 0;
  var deliveryInc = Number(form.getAttribute("data-delivery-inc")) || 0;
  var qty = form.querySelector("#qty");
  var preset = form.querySelector("#qty-preset");
  var name = form.querySelector("#name");
  var phone = form.querySelector("#phone");
  var address = form.querySelector("#address");
  var payment = form.querySelector("#payment");
  var totals = form.querySelectorAll("[data-total]");
  var weights = form.querySelectorAll("[data-detail-weight]");
  var deliveryNodes = form.querySelectorAll("[data-delivery]");
  var detailPayment = form.querySelector("[data-detail-payment]");
  var detailName = form.querySelector("[data-detail-name]");
  var detailPhone = form.querySelector("[data-detail-phone]");
  var detailAddress = form.querySelector("[data-detail-address]");
  var status = form.querySelector(".form__status");

  var money = function (value) {
    return "Rs " + Number(value || 0).toLocaleString("en-US", { maximumFractionDigits: 2 });
  };

  var readQty = function () {
    var value = Number(qty.value);
    return isFinite(value) && value > 0 ? value : 0;
  };

  var unitLabel = function (count) {
    if (unit !== "tin") return count + " " + unit;
    return count === 1 ? "1 tin" : count + " tins";
  };

  var deliveryFee = function (count) {
    if (!deliveryRate || !deliveryStep || count <= 0) return 0;
    var bands = Math.ceil(count / deliveryStep);
    return deliveryRate + deliveryInc * (bands - 1);
  };

  var paint = function () {
    var count = readQty();
    var fee = deliveryFee(count);
    var amount = money(rate * count + fee);
    totals.forEach(function (node) {
      node.textContent = amount;
    });
    deliveryNodes.forEach(function (node) {
      node.textContent = money(fee);
    });
    weights.forEach(function (node) {
      node.textContent = unitLabel(count);
    });
    if (preset) {
      var exact = Array.prototype.some.call(preset.options, function (option) {
        return option.value !== "" && Number(option.value) === count;
      });
      preset.value = exact ? String(count) : "";
    }
  };

  var setError = function (field, message) {
    var note = document.getElementById(field.id + "-error");
    if (message) field.setAttribute("aria-invalid", "true");
    else field.removeAttribute("aria-invalid");
    if (note) note.textContent = message;
    return !message;
  };

  var readPhone = function (text) {
    var digits = String(text || "").replace(/\D/g, "");
    var mode = "local";
    if (digits.indexOf("0092") === 0) {
      digits = digits.slice(4);
      mode = "intl";
    } else if (digits.indexOf("92") === 0) {
      digits = digits.slice(2);
      mode = "intl";
    } else if (digits.charAt(0) === "0") {
      digits = digits.slice(1);
    } else if (digits.charAt(0) !== "3") {
      mode = "raw";
    }
    return { mode: mode, national: digits.slice(0, mode === "raw" ? 11 : 10) };
  };

  var phoneText = function (info) {
    var head = info.national.slice(0, 3);
    var rest = info.national.slice(3);
    if (info.mode === "raw") return info.national;
    if (!info.national) return info.mode === "intl" ? "+92" : "0";
    if (info.mode === "intl") return "+92 " + head + (rest ? " " + rest : "");
    return "0" + head + (rest ? " " + rest : "");
  };

  var prevPhoneDigits = "";

  var formatPhone = function (event) {
    var raw = phone.value;
    var trimmed = raw.trim();
    if (trimmed === "+" || trimmed === "+9") {
      phone.value = trimmed;
      phone.setSelectionRange(trimmed.length, trimmed.length);
      prevPhoneDigits = "";
      return;
    }
    if (!raw.replace(/\D/g, "")) {
      phone.value = "";
      prevPhoneDigits = "";
      return;
    }
    var caret = phone.selectionStart;
    var before = readPhone(raw.slice(0, caret)).national.length;
    var info = readPhone(raw);
    var digits = info.national;
    if (
      event &&
      event.inputType === "deleteContentBackward" &&
      digits === prevPhoneDigits &&
      before > 0
    ) {
      digits = digits.slice(0, before - 1) + digits.slice(before);
      before -= 1;
      info = { mode: info.mode, national: digits };
    }
    var text = phoneText(info);
    phone.value = text;
    var prefixLen = info.mode === "intl" ? 3 : info.mode === "local" ? 1 : 0;
    var seen = 0;
    var pos = text.length;
    for (var i = 0; i < text.length; i++) {
      if (i < prefixLen) continue;
      if (/[0-9]/.test(text.charAt(i))) {
        if (seen === before) {
          pos = i;
          break;
        }
        seen += 1;
      }
    }
    phone.setSelectionRange(pos, pos);
    prevPhoneDigits = digits;
  };

  var rules = {
    qty: function (value) {
      var number = Number(value);
      if (!isFinite(number) || number <= 0) return "Enter how much you need.";
      if (maxQty && number > maxQty) return "Maximum order is " + maxLabel + ".";
      return "";
    },
    name: function (value) {
      return value.trim().length >= 2 ? "" : "Please tell us your name.";
    },
    phone: function (value) {
      if (!String(value || "").trim()) return "Please add your phone number.";
      return /^3\d{9}$/.test(readPhone(value).national)
        ? ""
        : "Add a Pakistani mobile number, like 0300 1234567.";
    },
    address: function (value) {
      var text = value.trim();
      if (!text) return "Please add your delivery address.";
      return /karachi/i.test(text) ? "" : "We deliver only in Karachi.";
    }
  };

  var syncDetails = function () {
    if (detailPayment && payment) {
      detailPayment.textContent = payment.options[payment.selectedIndex].textContent;
    }
  };

  var syncContact = function () {
    var blank = "Not added yet";
    if (detailName) detailName.textContent = name.value.trim() || blank;
    if (detailPhone) detailPhone.textContent = phone.value.trim() || blank;
    if (detailAddress) detailAddress.textContent = address.value.trim() || blank;
  };

  var clampQty = function () {
    if (!maxQty) return false;
    var number = Number(qty.value);
    if (isFinite(number) && number > maxQty) {
      qty.value = String(maxQty);
      return true;
    }
    return false;
  };

  qty.addEventListener("input", function () {
    var clamped = clampQty();
    if (clamped) setError(qty, "Maximum order is " + maxLabel + ".");
    else setError(qty, "");
    paint();
  });

  if (preset) {
    preset.addEventListener("change", function () {
      if (preset.value === "") {
        qty.focus();
        return;
      }
      qty.value = preset.value;
      qty.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();

    var fields = { qty: qty, name: name, phone: phone, address: address };
    var firstInvalid = null;

    Object.keys(fields).forEach(function (key) {
      var field = fields[key];
      var ok = setError(field, rules[key](field.value));
      if (!ok && !firstInvalid) firstInvalid = field;
    });

    if (firstInvalid) {
      status.textContent = "Some details are missing. Please check the fields above.";
      firstInvalid.focus();
      return;
    }

    var count = readQty();
    var fee = deliveryFee(count);
    var amount = rate * count + fee;
    var lines = [
      "New order from the website",
      "",
      "Item: " + item,
      "Quantity: " + unitLabel(count),
      "Rate: " + money(price) + " per " + rateUnit
    ];
    if (deliveryRate) lines.push("Delivery charges: " + money(fee));
    lines.push("Total Amount: " + money(amount));
    lines.push("");
    lines.push("Name: " + name.value.trim());
    lines.push("Phone: " + phone.value.trim());
    if (address && address.value.trim()) lines.push("Delivery address: " + address.value.trim());
    if (payment) lines.push("Payment: " + payment.value);
    lines.push("");
    lines.push("Please confirm the rate and the delivery time.");
    var body = lines.join("\n");

    status.textContent =
      "Opening WhatsApp with your order ready. Press send in WhatsApp to place the order. If it does not open, call us on " +
      CALL_TEXT +
      ".";

    var url = "https://wa.me/" + WHATSAPP + "?text=" + encodeURIComponent(body);
    var win = window.open(url, "_blank");
    if (win) {
      win.opener = null;
    } else {
      window.location.href = url;
    }
  });

  if (payment) {
    payment.addEventListener("change", syncDetails);
  }

  if (phone) {
    phone.addEventListener("input", formatPhone);
  }

  [name, phone, address].forEach(function (field) {
    if (field) field.addEventListener("input", syncContact);
  });

  [name, phone, address].forEach(function (field) {
    if (!field) return;
    field.addEventListener("input", function () {
      if (field.getAttribute("aria-invalid") === "true") setError(field, "");
    });
  });

  syncDetails();
  syncContact();
  paint();
})();
