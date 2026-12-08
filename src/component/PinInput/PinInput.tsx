import React, { useCallback, useEffect, useState } from "react";
import { Input } from "antd";

import { isMobileOrTabletCheck } from "../../helpers/checkMobileTablet";

import "./PinInput.less";

const PIN_CODE_LENGTH = 6;

const pinInput = (id: number | string) =>
  document.getElementById(String(id)) as HTMLInputElement;

export const PinInput = (props) => {
  const [lastFiledInput, setLastFiledInput] = useState(1);
  const [codeFromInput, setCodeFromInput] = useState(undefined);
  const isMobileOrTablet = isMobileOrTabletCheck();

  const keyDownListener = useCallback(
    (event) => {
      const keyPressed = event.key.toLowerCase();
      if (!isMobileOrTablet) {
        event.preventDefault();
        if (keyPressed === "backspace") {
          if (lastFiledInput > 1) {
            pinInput(lastFiledInput - 1).value = "";
            setLastFiledInput(lastFiledInput - 1);
          }
        } else if (keyPressed.length > 1) {
          // console.log(keyPressed);
        } else {
          pinInput(lastFiledInput).value = keyPressed;
          setLastFiledInput(lastFiledInput + 1);
          if (lastFiledInput + 1 === PIN_CODE_LENGTH + 1) {
            setLastFiledInput(1);
            const code =
              pinInput(1).value +
              pinInput(2).value +
              pinInput(3).value +
              pinInput(4).value +
              pinInput(5).value +
              pinInput(6).value;
            setTimeout(() => {
              pinInput(1).focus();
              pinInput(1).value = "";
              pinInput(2).value = "";
              pinInput(3).value = "";
              pinInput(4).value = "";
              pinInput(5).value = "";
              pinInput(6).value = "";
              setLastFiledInput(1);
              props.login(code);
            }, 500);
          }
        }
      } else if (keyPressed === "enter") {
        props.login(codeFromInput);
      }
    },
    [props, lastFiledInput, codeFromInput, isMobileOrTablet],
  );

  const handlerInputChange = (e) => {
    setCodeFromInput(e.target.value);
  };

  const clickHandler = (e) => {
    const inputID = parseInt(e.target.id, 10);
    let lastInputWithData = lastFiledInput;
    if (pinInput(1).value === "") {
      lastInputWithData = 1;
      setLastFiledInput(lastInputWithData);
    } else if (pinInput(2).value === "") {
      lastInputWithData = 2;
      setLastFiledInput(lastInputWithData);
    } else if (pinInput(3).value === "") {
      lastInputWithData = 3;
      setLastFiledInput(lastInputWithData);
    } else if (pinInput(4).value === "") {
      lastInputWithData = 4;
      setLastFiledInput(lastInputWithData);
    } else if (pinInput(5).value === "") {
      lastInputWithData = 5;
      setLastFiledInput(lastInputWithData);
    } else if (pinInput(6).value === "") {
      lastInputWithData = 6;
      setLastFiledInput(lastInputWithData);
    }
    pinInput(inputID).blur();
    pinInput(lastInputWithData).focus();
  };

  useEffect(() => {
    document.addEventListener("keydown", keyDownListener);
    return () => {
      document.removeEventListener("keydown", keyDownListener);
    };
  }, [keyDownListener]);

  return isMobileOrTablet ? (
    <div>
      <Input.Password
        id="code"
        onChange={handlerInputChange}
        placeholder="input code & confirm with enter"
        className="PinInput__mobileInput"
      />
      <br />
      <br />
      <br />
      <br />
    </div>
  ) : (
    <div>
      <form>
        <div className="PinInput__container">
          <input
            autoFocus
            id="1"
            className="PinInput__input"
            placeholder="_"
            maxLength={1}
            min={1}
            max={1}
            autoComplete="new-password"
          />
          <input
            id="2"
            className="PinInput__input"
            placeholder="_"
            maxLength={1}
            min={1}
            max={1}
            onClick={clickHandler}
            autoComplete="new-password"
          />
          <input
            id="3"
            className="PinInput__input"
            placeholder="_"
            maxLength={1}
            min={1}
            max={1}
            onClick={clickHandler}
            autoComplete="new-password"
          />
          <input
            id="4"
            className="PinInput__input"
            placeholder="_"
            maxLength={1}
            min={1}
            max={1}
            onClick={clickHandler}
            autoComplete="new-password"
          />
          <input
            id="5"
            className="PinInput__input"
            placeholder="_"
            maxLength={1}
            min={1}
            max={1}
            onClick={clickHandler}
            autoComplete="new-password"
          />
          <input
            id="6"
            className="PinInput__input"
            placeholder="_"
            maxLength={1}
            min={1}
            max={1}
            onClick={clickHandler}
            style={{ width: "40px" }}
            autoComplete="new-password"
          />
        </div>
      </form>
    </div>
  );
};
